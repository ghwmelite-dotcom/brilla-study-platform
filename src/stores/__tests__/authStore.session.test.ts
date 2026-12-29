// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { useAuthStore } from '../authStore';

const state = useAuthStore.getState;
const request = vi.fn<typeof fetch>();
const student = {
  id: 'student-1', email: 'learner@example.test', name: 'Ama',
  status: 'approved', role: 'student', xpPoints: 120, primaryExamTypeId: 'bece',
};
const ok = (data: unknown) => request.mockResolvedValueOnce(Response.json({ success: true, data }));

async function signIn(user = student) {
  ok({ user, token: 'synthetic-session' });
  await state().login(user.email, 'fixture-password', 'fixture-challenge');
}

beforeEach(() => {
  vi.stubGlobal('fetch', request.mockReset());
  useAuthStore.setState(useAuthStore.getInitialState(), true);
  api.setToken(null);
});

afterEach(() => {
  history.replaceState(null, '', '/');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

it('drops rejected sessions from memory and both persisted records', async () => {
  history.replaceState(null, '', '/login');
  await signIn();
  request.mockResolvedValueOnce(Response.json({ success: false }, { status: 401 }));
  await state().restoreSession();
  expect(state()).toMatchObject({
    user: null, token: null, isAuthenticated: false, hasRestoredSession: true, isRestoringSession: false,
  });
  expect(api.getToken()).toBeNull();
  expect(localStorage.getItem('brilla_token')).toBeNull();
  expect(localStorage.getItem('brilla-auth') ?? '').not.toContain('synthetic-session');
});

it('ignores a late session response after logout', async () => {
  await signIn();
  ok(student);
  const restoring = state().restoreSession();
  state().logout();
  await restoring;
  expect(state()).toMatchObject({ user: null, token: null, isAuthenticated: false, isRestoringSession: false });
  expect(localStorage.getItem('brilla-auth')).not.toContain('synthetic-session');
});

it('does not erase a newer login when an older request returns 401', async () => {
  history.replaceState(null, '', '/login');
  await signIn();
  request.mockResolvedValueOnce(Response.json({ success: false }, { status: 401 }));
  const restoring = state().restoreSession();
  state().setToken('replacement-session');
  await restoring;
  expect(localStorage.getItem('brilla_token')).toBe('replacement-session');
  expect(state()).toMatchObject({ token: 'replacement-session', isAuthenticated: true, isRestoringSession: false });
});

it('persists approved sign-in without passwords, then clears credentials on logout', async () => {
  await signIn();
  expect(request.mock.calls[0][0]).toMatch(/\/auth\/login$/);
  expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({
    email: student.email, password: 'fixture-password', turnstileToken: 'fixture-challenge',
  });
  state().updateProfile({ name: 'Afi' });
  const saved = JSON.parse(localStorage.getItem('brilla-auth')!);
  expect(saved.state).toMatchObject({
    user: { ...student, name: 'Afi' }, token: 'synthetic-session', isAuthenticated: true,
  });
  expect(JSON.stringify(saved)).not.toContain('fixture-password');
  state().logout();
  expect(api.getToken()).toBeNull();
  expect(localStorage.getItem('brilla_token')).toBeNull();
  expect(JSON.parse(localStorage.getItem('brilla-auth')!).state).toEqual({
    user: null, token: null, isAuthenticated: false,
  });
  await state().restoreSession();
  expect(request).toHaveBeenCalledTimes(1);
});

it('surfaces rejected credentials and network failures without a fallback account', async () => {
  request.mockResolvedValueOnce(Response.json({ error: 'Invalid credentials' }, { status: 401 }));
  await expect(state().login(student.email, 'invalid')).rejects.toThrow('Invalid credentials');
  expect(state()).toMatchObject({ isLoading: false, error: 'Invalid credentials', isAuthenticated: false });
  state().clearError();
  expect(state().error).toBeNull();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  request.mockRejectedValueOnce(new TypeError('offline'));
  await expect(state().login(student.email, 'invalid')).rejects.toThrow(/Network/);
  expect(state()).toMatchObject({ isLoading: false, token: null, isAuthenticated: false });
});

it('requires a registration code when requested and only signs in after approval', async () => {
  const data = { email: student.email, name: 'Ama', role: 'student' as const, password: 'fixture-password' };
  request.mockResolvedValueOnce(Response.json({
    success: false, error: 'Invite only', data: { codeRequired: true },
  }, { status: 400 }));
  await expect(state().register(data)).rejects.toMatchObject({ codeRequired: true });
  ok({ status: 'pending' });
  expect(await state().register(data)).toMatchObject({ status: 'pending' });
  expect(state().isAuthenticated).toBe(false);
  ok({ status: 'approved', user: student, token: 'new-session', referralCode: 'example' });
  expect(await state().register(data)).toMatchObject({ status: 'approved', referralCode: 'example' });
  expect(state()).toMatchObject({ token: 'new-session', isAuthenticated: true, error: null });
});

it('handles OAuth approval, missing credentials and successful return without contacting a provider', async () => {
  const callback = () => state().completeGoogleAuth('fixture-code', 'fixture-state');
  ok({ requiresApproval: true, isNewUser: true });
  expect(await callback()).toMatchObject({ requiresApproval: true });
  ok({ user: student });
  expect(await callback()).toMatchObject({ success: false });
  expect(state().isAuthenticated).toBe(false);
  ok({ user: student, token: 'oauth-session', isNewUser: false });
  expect(await callback()).toMatchObject({ success: true, isNewUser: false });
  expect(state()).toMatchObject({ token: 'oauth-session', isAuthenticated: true, user: { passwordSet: false } });
  ok({ hasPassword: false, providers: [{ provider: 'google', email: student.email }] });
  expect((await state().getLinkedProviders()).hasPassword).toBe(false);
  request.mockResolvedValueOnce(Response.json({ success: false, error: 'Password required' }));
  await expect(state().unlinkGoogle()).rejects.toThrow('Password required');
});

const admin = { ...student, id: 'admin-1', role: 'admin', email: 'admin@example.test' };

it('protects admin actions and prevents an admin disabling their own access', async () => {
  await signIn();
  const actions = [
    state().approveUser('id'), state().rejectUser('id', 'reason'), state().deleteUser('id'),
    state().deactivateUser('id'), state().reactivateUser('id'), state().updateUser('id', {}),
    state().createUser({ ...student, role: 'student' }), state().sendPasswordResetEmail('id'),
    state().extendUserTrial('id', 2), state().addUserCredits('id', 5),
    state().setUserTier('id', 'basic', 30), state().getUserSubscriptionDetails('id'),
  ];
  await Promise.all(actions.map(action => expect(action).rejects.toThrow(/admin/i)));
  expect(request).toHaveBeenCalledTimes(1);
  await signIn(admin);
  await expect(state().deleteUser(admin.id)).rejects.toThrow(/own account/);
  await expect(state().deactivateUser(admin.id)).rejects.toThrow(/own account/);
  expect(request).toHaveBeenCalledTimes(2);
});

it.each(['approve', 'reject'])('refreshes pending registrations after %s', async decision => {
  await signIn(admin);
  ok([{ ...student, school_name: 'Test School', status: 'pending' }]);
  await state().loadPendingUsers();
  expect(state().getPendingCount()).toBe(1);
  expect(state().pendingUsers[0]).toMatchObject({ schoolName: 'Test School' });
  ok({});
  ok([]);
  if (decision === 'approve') await state().approveUser(student.id);
  else await state().rejectUser(student.id, 'Duplicate');
  expect(request.mock.calls[2][0]).toContain('/admin/users/student-1/' + decision);
  expect(state().getPendingCount()).toBe(0);
});

it('combines account pages and counts only active accounts by role', async () => {
  await signIn(admin);
  ok({ users: [{ ...student, is_active: 1, xp_points: 45 }], total: 2 });
  ok({ users: [{ ...admin, is_active: 0, status: 'pending' }], total: 2 });
  await state().loadAllUsers();
  expect(request.mock.calls[2][0]).toContain('page=2');
  expect(state().allUsers[0]).toMatchObject({ isActive: true, xpPoints: 45 });
  expect(state().getUserStats()).toMatchObject({ students: 1, admins: 0, pending: 1, total: 2 });
});

it('creates a teacher with initial credits and refreshes the managed list', async () => {
  await signIn(admin);
  const teacher = { id: 'teacher', email: 'teacher@example.test', role: 'teacher' as const, name: 'Kojo' };
  ok(teacher);
  ok({ users: [{ ...teacher, is_active: 1 }], total: 1 });
  expect(await state().createUser(teacher)).toMatchObject({ aiGradingCredits: 50, passwordSet: false });
  expect(state().getUserStats().teachers).toBe(1);
});

it.each([
  ['deactivateUser', 'POST', '/deactivate'], ['reactivateUser', 'POST', '/reactivate'],
  ['sendPasswordResetEmail', 'POST', '/send-password-reset'], ['deleteUser', 'DELETE', ''],
] as const)('refreshes account state after %s', async (action, method, suffix) => {
  await signIn(admin);
  ok({});
  ok({ users: [], total: 0 });
  await state()[action](student.id);
  expect(request.mock.calls[1][0]).toContain('/admin/users/student-1' + suffix);
  expect(request.mock.calls[1][1]?.method).toBe(method);
  expect(request.mock.calls[2][0]).toContain('/admin/users?page=1');
});

it('does not submit privileged or read-only fields during profile updates', async () => {
  await signIn(admin);
  ok({});
  ok({ users: [{ ...student, name: 'Akua' }], total: 1 });
  await state().updateUser(student.id, { name: 'Akua', role: 'admin', aiGradingCredits: 9999 });
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({ name: 'Akua' });
  expect(state().allUsers[0]).toMatchObject({ name: 'Akua', role: 'student' });
});
