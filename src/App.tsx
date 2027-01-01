import { practicalPages, practicals } from '../shared/practicals';
import { PracticalGuide } from './growth/PracticalGuide';
import { houseLabel } from '../shared/house';
import { SearchHead } from './growth/SearchHead';
import { Visit } from './growth/Visit';
import { partnerDestination, partnerLogin } from './growth/partnerNavigation';
import { registrationSearch } from './growth/registrationIntent';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Suspense, useEffect, useState } from 'react';
import type { DemoSlug } from './growth/LabShowcase';
import { useAuthStore } from '@/stores/authStore';
import {followExams} from '@/lib/examCloud';
import { ToastContainer } from '@/components/toast';
import { PageLoader, ErrorBoundary } from '@/components/common';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import type { UserRole } from '@/types';

const Layout = lazyWithRetry(async () => ({ default: (await import('@/components/layout/Layout')).Layout }));
const StudentGuides = lazyWithRetry(() => import('./StudentGuides'));

// Wrapper for lazy-loaded components
function LazyPage({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

// Lazy loaded pages (direct imports for true code splitting)
const StudyMinute=lazyWithRetry(()=>import('./pages/StudyMinute'));
const TelegramPage=lazyWithRetry(()=>import('./growth/TelegramPractice'));
const HomePage = lazyWithRetry(() => import('@/pages/Home').then(m => ({ default: m.HomePage })));
const DashboardPage = lazyWithRetry(() => import('@/pages/Dashboard').then(m => ({ default: m.DashboardPage })));
const LandingPage = lazyWithRetry(() => import('@/pages/Landing').then(m => ({ default: m.LandingPage })));
const TopicsPage = lazyWithRetry(() => import('@/pages/Topics').then(m => ({ default: m.TopicsPage })));
const PracticePage = lazyWithRetry(() => import('@/pages/Practice').then(m => ({ default: m.PracticePage })));
const CompetitionPage = lazyWithRetry(() => import('@/pages/Competition').then(m => ({ default: m.CompetitionPage })));
const HouseCupPage = lazyWithRetry(() => import('@/pages/HouseCup').then(m => ({ default: m.HouseCupPage })));
const AnalyticsPage = lazyWithRetry(() => import('@/pages/Analytics').then(m => ({ default: m.AnalyticsPage })));
const BattlePage = lazyWithRetry(() => import('@/pages/Battle').then(m => ({ default: m.BattlePage })));
const TeamBattlePage = lazyWithRetry(() => import('@/pages/TeamBattle').then(m => ({ default: m.TeamBattlePage })));
const PastPapersPage = lazyWithRetry(() => import('@/pages/PastPapers').then(m => ({ default: m.PastPapers })));
const TakePaper = lazyWithRetry(() => import('@/pages/TakePaper'));
const PaperResults = lazyWithRetry(() => import('@/pages/PaperResults'));
const EssayPracticePage = lazyWithRetry(() => import('@/pages/EssayPractice').then(m => ({ default: m.EssayPracticePage })));
const StudioPage = lazyWithRetry(() => import('@/pages/Studio'));
const ContentManagementPage = lazyWithRetry(() => import('@/pages/ContentManagement').then(m => ({ default: m.ContentManagementPage })));
const MockExamsPage = lazyWithRetry(() => import('@/pages/MockExams').then(m => ({ default: m.MockExamsPage })));
const SubjectCatalogPage = lazyWithRetry(() => import('@/pages/SubjectCatalog').then(m => ({ default: m.SubjectCatalogPage })));
const CommunityPage = lazyWithRetry(() => import('@/pages/Community').then(m => ({ default: m.CommunityPage })));
const SettingsPage = lazyWithRetry(() => import('@/pages/Settings'));

const HelpCenter = lazyWithRetry(() => import('@/pages/HelpCenter'));
const NotificationsPage = lazyWithRetry(() => import('@/pages/NotificationsPage'));
const AdminApprovals = lazyWithRetry(() => import('@/pages/AdminApprovals'));
const UserManagement = lazyWithRetry(() => import('@/pages/UserManagement'));
const AuditLog = lazyWithRetry(() => import('@/pages/AuditLog'));
const AdminDashboard = lazyWithRetry(() => import('@/pages/AdminDashboard'));
const ClassPractice = import.meta.env.VITE_P104_CLASSES==='true' ? lazyWithRetry(() => import('./growth/ClassPractice')) : null;
const FamilyProgress = import.meta.env.VITE_P103_REPORTS==='true' ? lazyWithRetry(() => import('./growth/ProgressReport')) : null;
const Guide = lazyWithRetry(() => import('./growth/Guide'));
const TopicPage = lazyWithRetry(() => import('./growth/TopicPage'));
const SpeedRound = lazyWithRetry(() => import('./growth/SpeedRound'));
const Sponsor = lazyWithRetry(() => import('./growth/Sponsor'));
const SchoolWars = lazyWithRetry(() => import('./growth/SchoolWars'));
const Readiness = lazyWithRetry(() => import('./growth/Readiness'));
const ExamEditor = lazyWithRetry(() => import('./calendar/Editor'));
import { challenges } from './growth/pilot';
const PublicCalendar = lazyWithRetry(() => import('./calendar/PublicCalendar'));
const AdminAnalytics = lazyWithRetry(() => import('@/pages/AdminAnalytics'));
const AdminSubscriptions = lazyWithRetry(() => import('@/pages/AdminSubscriptions'));
const AdminAffiliates = lazyWithRetry(() => import('@/pages/AdminAffiliates'));
const AdminCampaigns = lazyWithRetry(() => import('@/pages/AdminCampaigns'));
const AdminAnnouncements = lazyWithRetry(() => import('@/pages/AdminAnnouncements'));
const AdminTutoringDirectory = lazyWithRetry(() => import('@/pages/admin/AdminTutoringDirectory'));
const AdminTeacherBonuses = lazyWithRetry(() => import('@/pages/admin/AdminTeacherBonuses'));
const AdminSchools = lazyWithRetry(() => import('@/pages/admin/AdminSchools'));

// Admin layout (lazy loaded)
const AdminLayout = lazyWithRetry(() => import('@/components/admin/layout/AdminLayout').then(m => ({ default: m.AdminLayout })));
const SetPasswordPage = lazyWithRetry(() => import('@/pages/SetPasswordPage').then(m => ({ default: m.SetPasswordPage })));
const ResetPasswordPage = lazyWithRetry(() => import('@/pages/ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })));
const ParentDashboardPage = lazyWithRetry(() => import('@/pages/ParentDashboard').then(m => ({ default: m.ParentDashboardPage })));
const ParentSettingsPage = lazyWithRetry(() => import('@/pages/ParentSettings').then(m => ({ default: m.ParentSettingsPage })));
const ParentReportsPage = lazyWithRetry(() => import('@/pages/ParentReports').then(m => ({ default: m.ParentReportsPage })));
const ParentNotificationsPage = lazyWithRetry(() => import('@/pages/ParentNotifications').then(m => ({ default: m.ParentNotificationsPage })));
const SchoolAdminDashboardPage = lazyWithRetry(() => import('@/pages/SchoolAdminDashboard'));
const VirtualLabPage = lazyWithRetry(() => import('@/components/lab').then(m => ({ default: m.VirtualLabPage })));

// Teacher pages (lazy loaded)
const TeacherDashboard = lazyWithRetry(() => import('@/pages/TeacherDashboard'));
const AssessmentList = lazyWithRetry(() => import('@/pages/AssessmentList'));
const AssessmentBuilder = lazyWithRetry(() => import('@/pages/AssessmentBuilder'));
const AssessmentGrading = lazyWithRetry(() => import('@/pages/AssessmentGrading'));
const ClassManagement = lazyWithRetry(() => import('@/pages/ClassManagement'));
const WhiteboardList = lazyWithRetry(() => import('@/pages/WhiteboardList'));
const WhiteboardEditor = lazyWithRetry(() => import('@/pages/WhiteboardEditor'));
const RecordingViewer = lazyWithRetry(() => import('@/pages/RecordingViewer'));

// Student assessment pages (lazy loaded)
const AssignedAssessments = lazyWithRetry(() => import('@/pages/AssignedAssessments'));
const TakeAssessment = lazyWithRetry(() => import('@/pages/TakeAssessment'));
const AssessmentResults = lazyWithRetry(() => import('@/pages/AssessmentResults'));
const QuestsPage = lazyWithRetry(() => import('@/pages/QuestsPage'));
const FriendsPage = lazyWithRetry(() => import('@/pages/FriendsPage'));
const StudyGroupsPage = lazyWithRetry(() => import('@/pages/StudyGroupsPage'));
const LeaderboardPage = lazyWithRetry(() => import('@/pages/Leaderboard'));
const LibraryPage = lazyWithRetry(() => import('@/pages/Library').then(m => ({ default: m.LibraryPage })));
const CounselorPage = lazyWithRetry(() => import('@/pages/Counselor').then(m => ({ default: m.CounselorPage })));
const MyPlanPage = lazyWithRetry(() => import('@/pages/MyPlan').then(m => ({ default: m.MyPlan })));
const ModerationDashboard = lazyWithRetry(() => import('@/pages/ModerationDashboard'));
const PricingPage = lazyWithRetry(() => import('@/pages/Pricing'));
const PartnerPreview = lazyWithRetry(() => import('@/pages/PartnerPreview'));
const AffiliatePage = lazyWithRetry(() => import('@/pages/Affiliate'));
const PaymentCallbackPage = lazyWithRetry(() => import('@/pages/PaymentCallback'));
const PrivacyPolicyPage = lazyWithRetry(() => import('@/pages/PrivacyPolicy'));
const TermsOfServicePage = lazyWithRetry(() => import('@/pages/TermsOfService'));

// Tutoring marketplace pages (lazy loaded)
const TeacherDirectory = lazyWithRetry(() => import('@/pages/TeacherDirectory'));
const TeacherPublicProfile = lazyWithRetry(() => import('@/pages/TeacherPublicProfile'));
const TeacherDirectorySetup = lazyWithRetry(() => import('@/pages/TeacherDirectorySetup'));
const TutoringRequests = lazyWithRetry(() => import('@/pages/TutoringRequests'));
const TutoringSessions = lazyWithRetry(() => import('@/pages/TutoringSessions'));
const TeacherTutoringDashboard = lazyWithRetry(() => import('@/pages/TeacherTutoringDashboard'));
const TeacherBonusStatus = lazyWithRetry(() => import('@/pages/TeacherBonusStatus'));
const TutorObservationDashboard = lazyWithRetry(() => import('@/pages/TutorObservationDashboard'));

// Exam mode pages (full-screen distraction-free)
const ExamModePractice = lazyWithRetry(() => import('@/pages/ExamModePractice'));
const ExamModeResults = lazyWithRetry(() => import('@/pages/ExamModeResults'));

// OAuth callback page
const OAuthCallback = lazyWithRetry(() => import('@/pages/OAuthCallback'));

// Exam setup wizard (O-Level / A-Level)
const ExamSetup = lazyWithRetry(() => import('@/pages/ExamSetup'));

// O/A Level Dashboard and Syllabus Browser
const OALevelDashboard = lazyWithRetry(() => import('@/pages/OALevelDashboard'));
const SyllabusBrowser = lazyWithRetry(() => import('@/pages/SyllabusBrowser'));

// AI Revision Classroom
const RevisionClassroom = lazyWithRetry(() => import('@/pages/RevisionClassroom'));

// Multiplayer Study Rooms
const StudyRooms = lazyWithRetry(() => import('@/pages/StudyRooms'));

// Immersive Learning Mode
const ImmersiveLearning = lazyWithRetry(() => import('@/pages/ImmersiveLearning'));

// Protected Route wrapper
function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    if (window.location.pathname.replace(/\/$/,'') === '/affiliate') return <Navigate to={partnerLogin(window.location.search)} replace />;
    const slug = window.location.pathname.match(/^\/virtual-lab\/([a-z-]+)\/?$/)?.[1];
    return <Navigate to={slug ? '/?login=true&practical='+slug : '/login'} replace />;
  }
  if (allowedRoles && (!user || !allowedRoles.includes(user.role))) return <Navigate to="/dashboard" replace />;

  return <>{children}</>;
}

// Login Page - Redirects to the landing page with the full auth modal
// (email/password + Google). Previously this was a placeholder offering
// only a Google button — a dead end for credential users, made worse by
// ProtectedRoute and the 401 handler both sending users here.
function LoginPage() {
  const { isAuthenticated } = useAuthStore();

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const ref = new URLSearchParams(window.location.search).get('ref');
  return <Navigate to={`/?login=true${ref ? `&ref=${encodeURIComponent(ref)}` : ''}`} replace />;
}

// Register Page - Redirects to landing page with registration modal
function RegisterPage() {
  const { isAuthenticated } = useAuthStore();

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to={new URLSearchParams(window.location.search).has('affiliate') ? partnerDestination(window.location.search) : '/dashboard'} replace />;
  }

  // Redirect to landing page with register modal, preserving the affiliate
  // referral code (/api/affiliates/ref/:code lands users on /register?ref=CODE)
  return <Navigate to={registrationSearch(window.location.search)} replace />;
}

// Profile Page (placeholder)
function ProfilePage() {
  const { user } = useAuthStore();

  if (!user) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-display font-bold text-neutral-900">Profile</h1>
      <div className="bg-white rounded-xl shadow-card p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-20 h-20 rounded-full bg-primary flex items-center justify-center">
            <span className="text-white text-2xl font-bold">
              {user.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-neutral-900">{user.name}</h2>
            <p className="text-neutral-500">{user.email}</p>
            <p className="text-sm text-primary">Level {user.level}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-neutral-50 rounded-lg text-center">
            <p className="text-2xl font-bold text-primary">{user.xpPoints}</p>
            <p className="text-sm text-neutral-500">XP Points</p>
          </div>
          <div className="p-4 bg-neutral-50 rounded-lg text-center">
            <p className="text-2xl font-bold text-orange-500">{user.streakDays}</p>
            <p className="text-sm text-neutral-500">Day Streak</p>
          </div>
          <div className="p-4 bg-neutral-50 rounded-lg text-center">
            <p className="text-2xl font-bold text-neutral-900">{houseLabel(user.house) || 'N/A'}</p>
            <p className="text-sm text-neutral-500">House</p>
          </div>
          <div className="p-4 bg-neutral-50 rounded-lg text-center">
            <p className="text-2xl font-bold text-neutral-900">Year {user.yearGroup || 'N/A'}</p>
            <p className="text-sm text-neutral-500">Year Group</p>
          </div>
        </div>
      </div>
    </div>
  );
}

// Home route - shows landing for guests, home for authenticated users
function HomeRoute() {
  // Capture entry before Visit records this page and before the lazy landing chunk arrives.
  const [firstVisit] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return !location.hash && !localStorage.getItem('brilla:first-touch:v1') &&
        !['login','register','studyMonths','practical','ref','code','reference'].some(key => params.has(key));
    } catch { return false; }
  });
  const [labIntent, setLabIntent] = useState<DemoSlug>();
  const [practical] = useState(() => new URLSearchParams(window.location.search).get('practical'));
  const [term] = useState(() => Number(new URLSearchParams(window.location.search).get('studyMonths')));
  const { isAuthenticated, user } = useAuthStore();

  if (!isAuthenticated) {
    return <LazyPage><LandingPage firstVisit={firstVisit} onLabIntent={setLabIntent} /></LazyPage>;
  }

  if (labIntent && user?.role === 'student') {
    return <Navigate replace to={`/virtual-lab/${labIntent}`} />;
  }

  if (user?.role === 'student' && practical && practicals.some(s=>s.examples.some(e=>e[0]===practical))) {
    return <Navigate replace to={'/virtual-lab/'+practical} />;
  }
  if (user?.role === 'student' && Number.isInteger(term) && term >= 1 && term <= 12) {
    return <Navigate replace to={'/pricing?months=' + term} />;
  }

  if (user?.partnerHome || new URLSearchParams(window.location.search).has('affiliate')) {
    return <Navigate replace to={partnerDestination(window.location.search)} />;
  }

  // Redirect admins to admin dashboard
  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  // Redirect parents to parent dashboard
  if (user?.role === 'parent') {
    return <Navigate to="/parent" replace />;
  }

  // Redirect school admins to the school dashboard
  if (user?.role === 'school_admin') {
    return <Navigate to="/school-admin" replace />;
  }

  return (
    <LazyPage><Layout>
      <div className="max-w-7xl mx-auto px-4 py-6 lg:px-6">
        <LazyPage><HomePage /></LazyPage>
      </div>
    </Layout></LazyPage>
  );
}


// Main App component
function App() {
  const examStudent=useAuthStore(s=>s.hasRestoredSession && s.isAuthenticated && s.user?.role==='student'?s.user.id:null);
  useEffect(()=>examStudent?followExams(examStudent):undefined,[examStudent]);
  const hasAuthHydrated = useAuthStore((state) => state.hasHydrated);
  const hasRestoredSession = useAuthStore((state) => state.hasRestoredSession);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const authenticated = useAuthStore(s => s.isAuthenticated);
  // Keep the existing browser readiness signal for deployed journey monitors.
  useEffect(() => {
    if (hasAuthHydrated && hasRestoredSession) {
      try { sessionStorage.setItem('brilla_splash_shown', 'true'); } catch { /* storage disabled */ }
    }
  }, [hasAuthHydrated, hasRestoredSession]);

  useEffect(() => {
    if (hasAuthHydrated && !hasRestoredSession) {
      void restoreSession();
    }
  }, [hasAuthHydrated, hasRestoredSession, restoreSession]);


  // Persisted auth is restored asynchronously by Zustand. Do not mount route
  // guards or authenticated startup effects until that restoration completes;
  // otherwise a hard refresh can briefly look logged out and erase the session.
  if (!hasAuthHydrated || !hasRestoredSession) {
    return <PageLoader />;
  }

  return (
    <BrowserRouter>
      <Visit />
      <SearchHead />
      <ErrorBoundary>
      <Routes>
        {/* Landing page for guests, home for authenticated (no nested layout) */}
        <Route path="/" element={<HomeRoute />} />
        <Route path="/partners" element={<LazyPage><PartnerPreview /></LazyPage>} />

        {/* Auth routes (no layout) */}
        <Route path="/study-minute" element={<LazyPage><StudyMinute/></LazyPage>} />
        <Route path="/telegram/" element={<LazyPage><TelegramPage/></LazyPage>} />
        {practicalPages.map(p=><Route key={p.path} path={p.path} element={<PracticalGuide path={p.path}/>}/>)}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/revision/:guide/:topic" element={<LazyPage><TopicPage /></LazyPage>} />
        <Route path="/revision/:slug" element={<LazyPage><Guide /></LazyPage>} />
        <Route path="/nsmq" element={<LazyPage><SpeedRound /></LazyPage>} />
        {ClassPractice&&<Route path="/class-practice" element={<LazyPage><ClassPractice /></LazyPage>} />}
        {FamilyProgress&&<Route path="/family-progress" element={<LazyPage><FamilyProgress /></LazyPage>} />}
        <Route path="/sponsor" element={<LazyPage><Sponsor /></LazyPage>} />
        {['/bece-2027','/wassce-2027','/exam-countdown','/exam-timetable'].map(path=>
          <Route key={path} path={path} element={<LazyPage><PublicCalendar /></LazyPage>} />)}
        {challenges && <Route path="/school-wars" element={<LazyPage><SchoolWars /></LazyPage>} />}
        {challenges && <Route path="/challenge/:exam/:subject" element={<LazyPage><Readiness key={location.pathname+location.search}/></LazyPage>} />}
        <Route path="/readiness" element={<LazyPage><Readiness /></LazyPage>} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/set-password" element={<LazyPage><SetPasswordPage /></LazyPage>} />
        <Route path="/reset-password" element={<LazyPage><ResetPasswordPage /></LazyPage>} />
        <Route path="/oauth/callback" element={<LazyPage><OAuthCallback /></LazyPage>} />

        {/* Legal pages (no layout) */}
        <Route path="/privacy" element={<LazyPage><PrivacyPolicyPage /></LazyPage>} />
        <Route path="/terms" element={<LazyPage><TermsOfServicePage /></LazyPage>} />

        {/* Exam mode routes (full-screen, distraction-free, no layout) */}
        <Route
          path="/exam/practice"
          element={
            <ProtectedRoute>
              <LazyPage><ExamModePractice /></LazyPage>
            </ProtectedRoute>
          }
        />
        <Route
          path="/exam/results"
          element={
            <ProtectedRoute>
              <LazyPage><ExamModeResults /></LazyPage>
            </ProtectedRoute>
          }
        />
        <Route
          path="/practice/results"
          element={
            <ProtectedRoute>
              <LazyPage><ExamModeResults /></LazyPage>
            </ProtectedRoute>
          }
        />

        {/* AI Revision Classroom - full-screen immersive (no layout) */}
        <Route
          path="/revision-classroom"
          element={
            <ProtectedRoute>
              <LazyPage><RevisionClassroom /></LazyPage>
            </ProtectedRoute>
          }
        />

        {/* Multiplayer Study Rooms - full-screen immersive (no layout) */}
        <Route
          path="/study-rooms"
          element={
            <ProtectedRoute>
              <LazyPage><StudyRooms /></LazyPage>
            </ProtectedRoute>
          }
        />

        {/* Immersive Learning Mode - zero distraction focus mode (no layout) */}
        <Route
          path="/immersive-learning"
          element={
            <ProtectedRoute>
              <LazyPage><ImmersiveLearning /></LazyPage>
            </ProtectedRoute>
          }
        />

        {/* Past Papers & Mock Exams - distraction-free (no layout) */}
        <Route
          path="/past-papers/:paperId"
          element={
            <ProtectedRoute>
              <LazyPage><TakePaper /></LazyPage>
            </ProtectedRoute>
          }
        />
        <Route
          path="/mock-exams/:paperId"
          element={
            <ProtectedRoute>
              <LazyPage><TakePaper /></LazyPage>
            </ProtectedRoute>
          }
        />

        <Route path="/affiliate" element={<ProtectedRoute><LazyPage><AffiliatePage /></LazyPage></ProtectedRoute>}/>
        {/* Main app routes (with layout) */}
        <Route element={<LazyPage><Layout /></LazyPage>}>
          <Route
            path="dashboard"
            element={
              <ProtectedRoute>
                <LazyPage><DashboardPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="topics"
            element={
              <ProtectedRoute>
                <LazyPage><TopicsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="topics/:subjectSlug"
            element={
              <ProtectedRoute>
                <LazyPage><TopicsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="topics/:subjectSlug/:topicSlug"
            element={
              <ProtectedRoute>
                <LazyPage><TopicsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="practice"
            element={
              <ProtectedRoute>
                <LazyPage><PracticePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="practice/essay"
            element={
              <ProtectedRoute>
                <LazyPage><EssayPracticePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="competition"
            element={
              <ProtectedRoute>
                <LazyPage><CompetitionPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route path="leaderboard" element={<LazyPage><LeaderboardPage /></LazyPage>} />
          <Route
            path="quests"
            element={
              <ProtectedRoute>
                <LazyPage><QuestsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="friends"
            element={
              <ProtectedRoute>
                <LazyPage><FriendsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="study-groups"
            element={
              <ProtectedRoute>
                <LazyPage><StudyGroupsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="study-groups/:groupId"
            element={
              <ProtectedRoute>
                <LazyPage><StudyGroupsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="house-cup"
            element={
              <ProtectedRoute>
                <LazyPage><HouseCupPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="analytics"
            element={
              <ProtectedRoute>
                <LazyPage><AnalyticsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="battle"
            element={
              <ProtectedRoute>
                <LazyPage><BattlePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="battle/:id"
            element={
              <ProtectedRoute>
                <LazyPage><BattlePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="team-battle"
            element={
              <ProtectedRoute>
                <LazyPage><TeamBattlePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="team-battle/:id"
            element={
              <ProtectedRoute>
                <LazyPage><TeamBattlePage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route path="past-papers" element={<LazyPage><PastPapersPage /></LazyPage>} />
          <Route
            path="past-papers/results/:attemptId"
            element={
              <ProtectedRoute>
                <LazyPage><PaperResults /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route path="mock-exams" element={<LazyPage><MockExamsPage /></LazyPage>} />
          <Route path="catalog" element={<LazyPage><SubjectCatalogPage /></LazyPage>} />
          <Route
            path="virtual-lab"
            element={
              <ProtectedRoute>
                <LazyPage><VirtualLabPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="virtual-lab/:experimentSlug"
            element={
              <ProtectedRoute>
                <LazyPage><VirtualLabPage /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* E-Library routes */}
          <Route path="library" element={<LazyPage><LibraryPage /></LazyPage>} />
          <Route path="library/:resourceId" element={<LazyPage><LibraryPage /></LazyPage>} />
          <Route
            path="library/collections"
            element={
              <ProtectedRoute>
                <LazyPage><LibraryPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="library/collections/:collectionId"
            element={
              <ProtectedRoute>
                <LazyPage><LibraryPage /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* AI Counselor routes */}
          <Route
            path="counselor"
            element={
              <ProtectedRoute>
                <LazyPage><CounselorPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="counselor/:conversationId"
            element={
              <ProtectedRoute>
                <LazyPage><CounselorPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="my-plan"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <LazyPage><MyPlanPage /></LazyPage>
              </ProtectedRoute>
            }
          />


          <Route
            path="community"
            element={
              <ProtectedRoute>
                <LazyPage><CommunityPage /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* O-Level / A-Level Exam Setup */}
          <Route path="exam-setup" element={<LazyPage><ExamSetup /></LazyPage>} />

          {/* O/A Level Dashboard and Syllabus Browser */}
          <Route
            path="oa-level"
            element={
              <ProtectedRoute>
                <LazyPage><OALevelDashboard /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="oa-level/syllabus/:specificationId"
            element={
              <ProtectedRoute>
                <LazyPage><SyllabusBrowser /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* Pricing and Subscription routes */}
          <Route path="pricing" element={<LazyPage><PricingPage /></LazyPage>} />
          <Route
            path="payment/callback"
            element={
              <ProtectedRoute>
                <LazyPage><PaymentCallbackPage /></LazyPage>
              </ProtectedRoute>
            }
          />



          {/* Tutoring Marketplace routes */}
          <Route path="tutors" element={<LazyPage><TeacherDirectory /></LazyPage>} />
          <Route path="tutors/:id" element={<LazyPage><TeacherPublicProfile /></LazyPage>} />
          <Route
            path="tutoring/requests"
            element={
              <ProtectedRoute>
                <LazyPage><TutoringRequests /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="tutoring/sessions"
            element={
              <ProtectedRoute>
                <LazyPage><TutoringSessions /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="tutor-classroom"
            element={
              <ProtectedRoute>
                <LazyPage><TutorObservationDashboard /></LazyPage>
              </ProtectedRoute>
            }
          />

          <Route
            path="profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute>
                <LazyPage><SettingsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route path="academic-studio" element={
            <ProtectedRoute allowedRoles={['teacher','admin']}>
              <LazyPage><StudioPage /></LazyPage>
            </ProtectedRoute>
          } />
          <Route
            path="content"
            element={
              <ProtectedRoute>
                <LazyPage><ContentManagementPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="help"
            element={
              <ProtectedRoute>
                <LazyPage><HelpCenter /></LazyPage>
              </ProtectedRoute>
            }
          />

          <Route path="notifications" element={<ProtectedRoute><LazyPage><NotificationsPage /></LazyPage></ProtectedRoute>} />

          {/* Parent routes */}
          <Route
            path="parent"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <LazyPage><ParentDashboardPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="parent/notifications"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <LazyPage><ParentNotificationsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="parent/settings"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <LazyPage><ParentSettingsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="parent/reports"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <LazyPage><ParentReportsPage /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="parent/reports/:reportId"
            element={
              <ProtectedRoute allowedRoles={['parent']}>
                <LazyPage><ParentReportsPage /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* School admin routes */}
          <Route
            path="school-admin"
            element={
              <ProtectedRoute allowedRoles={['school_admin']}>
                <LazyPage><SchoolAdminDashboardPage /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* Teacher routes */}
          <Route
            path="teacher"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><TeacherDashboard /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/assessments"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><AssessmentList /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/assessments/new"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><AssessmentBuilder /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/assessments/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><AssessmentBuilder /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/grading"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><AssessmentGrading /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/classes"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><ClassManagement /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/whiteboard"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><WhiteboardList /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/whiteboard/new"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><WhiteboardEditor /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/whiteboard/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><WhiteboardEditor /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/whiteboard/recording/:id"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><RecordingViewer /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/directory-profile"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><TeacherDirectorySetup /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/tutoring"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><TeacherTutoringDashboard /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="teacher/bonus"
            element={
              <ProtectedRoute allowedRoles={['teacher']}>
                <LazyPage><TeacherBonusStatus /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* Student assessment routes */}
          <Route
            path="assessments"
            element={
              <ProtectedRoute>
                <LazyPage><AssignedAssessments /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="assessments/:id/take"
            element={
              <ProtectedRoute>
                <LazyPage><TakeAssessment /></LazyPage>
              </ProtectedRoute>
            }
          />
          <Route
            path="assessments/:id/results"
            element={
              <ProtectedRoute>
                <LazyPage><AssessmentResults /></LazyPage>
              </ProtectedRoute>
            }
          />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>

        {/* Admin routes with dedicated dark layout */}
        <Route
          path="admin"
          element={
            <LazyPage>
              <AdminLayout />
            </LazyPage>
          }
        >
          <Route index element={<LazyPage><AdminDashboard /></LazyPage>} />
          <Route path="analytics" element={<LazyPage><AdminAnalytics /></LazyPage>} />
          <Route path="notifications" element={<LazyPage><NotificationsPage /></LazyPage>} />
          <Route path="exam-calendar" element={<LazyPage><ExamEditor /></LazyPage>} />
          <Route path="approvals" element={<LazyPage><AdminApprovals /></LazyPage>} />
          <Route path="users" element={<LazyPage><UserManagement /></LazyPage>} />
          <Route path="content" element={<LazyPage><ContentManagementPage /></LazyPage>} />
          <Route path="moderation" element={<LazyPage><ModerationDashboard /></LazyPage>} />
          <Route path="audit" element={<LazyPage><AuditLog /></LazyPage>} />
          <Route path="settings" element={<LazyPage><SettingsPage /></LazyPage>} />
          <Route path="subscriptions" element={<LazyPage><AdminSubscriptions /></LazyPage>} />
          <Route path="affiliates" element={<LazyPage><AdminAffiliates /></LazyPage>} />
          <Route path="campaigns" element={<LazyPage><AdminCampaigns /></LazyPage>} />
          <Route path="announcements" element={<LazyPage><AdminAnnouncements /></LazyPage>} />
          <Route path="tutoring" element={<LazyPage><AdminTutoringDirectory /></LazyPage>} />
          <Route path="teacher-bonuses" element={<LazyPage><AdminTeacherBonuses /></LazyPage>} />
          <Route path="schools" element={<LazyPage><AdminSchools /></LazyPage>} />
        </Route>
      </Routes>
      </ErrorBoundary>

      {authenticated && <Suspense fallback={null}><StudentGuides /></Suspense>}

      {/* Global Toast Notifications */}
      <ToastContainer />
    </BrowserRouter>
  );
}

export default App;
