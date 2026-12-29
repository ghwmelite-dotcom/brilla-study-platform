import { beforeEach, expect, it, vi } from 'vitest';
import { useNotificationStore as store, type Notification } from './notificationStore';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api', () => ({ api }));
const item: Notification = { id: 'one', title: 'Practice', type: 'reminder', message: 'Review', createdAt: '2026-01-01', isRead: false };
const state = store.getState;
beforeEach(() => {
  vi.resetAllMocks();
  store.setState({ ...store.getInitialState(), notifications: [item], unreadCount: 2 });
});

it.each(['markAsRead','markAllAsRead','deleteNotification'] as const)('preserves the inbox on rejected %s', async action => {
  api.post.mockResolvedValue({success:false});
  api.delete.mockResolvedValue({success:false});
  await state()[action](item.id);
  expect(state().notifications).toEqual([item]);
  expect(state().unreadCount).toBe(2);
});

it('counts two overlapping reads and subsequent deletion only once', async () => {
  api.post.mockResolvedValue({success:true});
  api.delete.mockResolvedValue({success:true});
  await Promise.all([state().markAsRead(item.id),state().markAsRead(item.id)]);
  await state().deleteNotification(item.id);
  expect(state().notifications).toEqual([]);
  expect(state().unreadCount).toBe(1);
});

it('reloads unread items and clears them after confirmation', async () => {
  api.get.mockResolvedValue({success:true,data:{notifications:[item],unreadCount:1}});
  await state().fetchNotifications(true);
  expect(api.get).toHaveBeenCalledWith('/notifications?unread=true');
  expect(state().unreadCount).toBe(1);
  api.post.mockResolvedValue({success:true});
  await state().markAllAsRead();
  expect(state().notifications[0].isRead).toBe(true);
  expect(state().unreadCount).toBe(0);
});

it('switches between inbox, streak and XP without leaving overlapping panels', async () => {
  api.get.mockResolvedValue({success:true,data:{notifications:[],unreadCount:0}});
  state().toggleNotificationPanel();
  expect(state().isNotificationPanelOpen).toBe(true);
  state().toggleStreakPopup();
  expect(state().isNotificationPanelOpen).toBe(false);
  expect(state().isStreakPopupOpen).toBe(true);
  state().toggleXPPopup();
  expect(state().isStreakPopupOpen).toBe(false);
  expect(state().isXPPopupOpen).toBe(true);
  state().closeAllPopups();
  await Promise.resolve();
  expect(state()).toMatchObject({isXPPopupOpen:false,isLoadingXP:false,isLoadingStreak:false});
  expect(api.get.mock.calls.map(([url])=>url)).toEqual(['/notifications','/notifications/streak','/notifications/xp']);
});
