import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './store/AuthContext';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import AuditsPage from './pages/AuditsPage';
import AuditDetailPage from './pages/AuditDetailPage';
import TemplatesPage from './pages/TemplatesPage';
import TemplateEditorPage from './pages/TemplateEditorPage';
import UsersPage from './pages/UsersPage';
import IssuesPage from './pages/IssuesPage';
import CorrectiveActionsPage from './pages/CorrectiveActionsPage';
import RequestsPage from './pages/RequestsPage';
import RequestDetailPage from './pages/RequestDetailPage';
import SearchPage from './pages/SearchPage';
import AdminAuditTrailPage from './pages/AdminAuditTrailPage';
import SecurityPage from './pages/SecurityPage';
import ProcedureWorkflowPage from './pages/ProcedureWorkflowPage';
import AuditPlansPage from './pages/AuditPlansPage';
import AuditProgramsPage from './pages/AuditProgramsPage';
import AuditReportsPage from './pages/AuditReportsPage';
import CompaniesPage from './pages/CompaniesPage';
import CorrectivePlansPage from './pages/CorrectivePlansPage';
import OutgoingEmailsPage from './pages/OutgoingEmailsPage';
import ProcedureControlPage from './pages/ProcedureControlPage';
import FranchiseProfilesPage from './pages/FranchiseProfilesPage';
import FranchiseAuditsPage from './pages/FranchiseAuditsPage';
import FranchiseNoticesPage from './pages/FranchiseNoticesPage';
import FranchiseInterviewsPage from './pages/FranchiseInterviewsPage';
import FranchiseActsPage from './pages/FranchiseActsPage';
import FranchisePrescriptionsPage from './pages/FranchisePrescriptionsPage';
import FranchiseProgramsPage from './pages/FranchiseProgramsPage';
import FranchiseObjectionsPage from './pages/FranchiseObjectionsPage';
import FranchiseOrdersPage from './pages/FranchiseOrdersPage';
import FranchiseAnnualPlansPage from './pages/FranchiseAnnualPlansPage';
import FranchiseMeetingsPage from './pages/FranchiseMeetingsPage';
import FranchiseRemediationReportsPage from './pages/FranchiseRemediationReportsPage';
import FranchiseClosureRegistryPage from './pages/FranchiseClosureRegistryPage';
import FranchiseDeliveryPage from './pages/FranchiseDeliveryPage';
import FranchiseClosuresPage from './pages/FranchiseClosuresPage';
import FranchiseAttachmentsPage from './pages/FranchiseAttachmentsPage';
import FranchiseEscalationsPage from './pages/FranchiseEscalationsPage';
import FranchiseRatingHistoryPage from './pages/FranchiseRatingHistoryPage';
import FranchiseNotificationsPage from './pages/FranchiseNotificationsPage';
import FranchiseDocumentSearchPage from './pages/FranchiseDocumentSearchPage';
import AuditorPoolPage from './pages/AuditorPoolPage';
import AuditCalendarPage from './pages/AuditCalendarPage';
import AuditorAssignmentNotificationsPage from './pages/AuditorAssignmentNotificationsPage';
import AuditorSchedulePage from './pages/AuditorSchedulePage';
import FranchiseWorkspacePage from './pages/FranchiseWorkspacePage';
import FranchisePartnerPage from './pages/FranchisePartnerPage';
import FranchiseRegistryWorkspacePage from './pages/FranchiseRegistryWorkspacePage';
import ManagementPage from './pages/ManagementPage';
import MyWorkPage from './pages/MyWorkPage';
import NotificationsPage from './pages/NotificationsPage';
import AnalyticsTasksPage from './pages/AnalyticsTasksPage';
import AnalyticsTaskDetailPage from './pages/AnalyticsTaskDetailPage';
import './index.css';

const DEFAULT_ROLES = ['admin', 'auditor', 'customer'];
const ANALYTICS_ROLES = ['admin', 'auditor', 'analyst', 'customer'];

function RouterEventBridge() {
  const navigate = useNavigate();
  const location = useLocation();

  React.useEffect(() => {
    const handleAuthRequired = () => {
      if (location.pathname !== '/login') navigate('/login', { replace: true });
    };

    window.addEventListener('app:auth-required', handleAuthRequired);
    return () => {
      window.removeEventListener('app:auth-required', handleAuthRequired);
    };
  }, [location.pathname, navigate]);

  return null;
}

function PrivateRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 32 }}>Проверяем доступ…</div>;
  const isAuthorized = Boolean(user) && (!roles || roles.includes(user.role));
  if (!user) return <Navigate to="/login" replace />;
  if (!isAuthorized) {
    return <Navigate to={user.role === 'analyst' ? '/analytics/tasks' : '/dashboard'} replace />;
  }
  return children;
}

function DefaultHome() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'customer') return <Navigate to="/my-work" replace />;
  if (user.role === 'analyst') return <Navigate to="/analytics/tasks" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <RouterEventBridge />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<PrivateRoute><Layout /></PrivateRoute>}>
              <Route index element={<DefaultHome />} />
              <Route path="dashboard" element={<PrivateRoute roles={DEFAULT_ROLES}><DashboardPage /></PrivateRoute>} />
              <Route path="my-work" element={<PrivateRoute roles={DEFAULT_ROLES}><MyWorkPage /></PrivateRoute>} />
              <Route path="audits" element={<PrivateRoute roles={DEFAULT_ROLES}><AuditsPage /></PrivateRoute>} />
              <Route path="audits/:id" element={<PrivateRoute roles={DEFAULT_ROLES}><AuditDetailPage /></PrivateRoute>} />
              <Route path="requests" element={<PrivateRoute roles={DEFAULT_ROLES}><RequestsPage /></PrivateRoute>} />
              <Route path="requests/:id" element={<PrivateRoute roles={DEFAULT_ROLES}><RequestDetailPage /></PrivateRoute>} />
              <Route path="audit-calendar" element={<PrivateRoute roles={DEFAULT_ROLES}><AuditCalendarPage /></PrivateRoute>} />
              <Route path="issues" element={<PrivateRoute roles={DEFAULT_ROLES}><IssuesPage /></PrivateRoute>} />
              <Route path="corrective-actions" element={<PrivateRoute roles={DEFAULT_ROLES}><CorrectiveActionsPage /></PrivateRoute>} />
              <Route path="search" element={<PrivateRoute roles={DEFAULT_ROLES}><SearchPage /></PrivateRoute>} />
              <Route path="notifications" element={<PrivateRoute roles={DEFAULT_ROLES}><NotificationsPage /></PrivateRoute>} />
              <Route path="security" element={<PrivateRoute roles={DEFAULT_ROLES}><SecurityPage /></PrivateRoute>} />

              <Route path="franchise" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseWorkspacePage /></PrivateRoute>} />
              <Route path="franchise/registry" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseRegistryWorkspacePage /></PrivateRoute>} />
              <Route path="franchise/partners/:companyId" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchisePartnerPage /></PrivateRoute>} />
              <Route path="franchise/profiles" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseProfilesPage /></PrivateRoute>} />
              <Route path="franchise/audits" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseAuditsPage /></PrivateRoute>} />
              <Route path="franchise/notices" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseNoticesPage /></PrivateRoute>} />
              <Route path="franchise/interviews" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseInterviewsPage /></PrivateRoute>} />
              <Route path="franchise/programs" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseProgramsPage /></PrivateRoute>} />
              <Route path="franchise/acts" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseActsPage /></PrivateRoute>} />
              <Route path="franchise/prescriptions" element={<PrivateRoute roles={['admin', 'auditor']}><FranchisePrescriptionsPage /></PrivateRoute>} />
              <Route path="franchise/objections" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseObjectionsPage /></PrivateRoute>} />
              <Route path="franchise/orders" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseOrdersPage /></PrivateRoute>} />
              <Route path="franchise/annual-plans" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseAnnualPlansPage /></PrivateRoute>} />
              <Route path="franchise/meetings" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseMeetingsPage /></PrivateRoute>} />
              <Route path="franchise/remediation-reports" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseRemediationReportsPage /></PrivateRoute>} />
              <Route path="franchise/closure-registry" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseClosureRegistryPage /></PrivateRoute>} />
              <Route path="franchise/delivery" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseDeliveryPage /></PrivateRoute>} />
              <Route path="franchise/closures" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseClosuresPage /></PrivateRoute>} />
              <Route path="franchise/attachments" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseAttachmentsPage /></PrivateRoute>} />
              <Route path="franchise/escalations" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseEscalationsPage /></PrivateRoute>} />
              <Route path="franchise/rating-history" element={<PrivateRoute roles={['admin', 'auditor']}><FranchiseRatingHistoryPage /></PrivateRoute>} />
              <Route path="franchise/notifications" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseNotificationsPage /></PrivateRoute>} />
              <Route path="franchise/search" element={<PrivateRoute roles={['admin', 'auditor', 'customer']}><FranchiseDocumentSearchPage /></PrivateRoute>} />

              <Route path="analytics/tasks" element={<PrivateRoute roles={ANALYTICS_ROLES}><AnalyticsTasksPage /></PrivateRoute>} />
              <Route path="analytics/tasks/:taskId" element={<PrivateRoute roles={ANALYTICS_ROLES}><AnalyticsTaskDetailPage /></PrivateRoute>} />

              <Route path="management" element={<PrivateRoute roles={['admin', 'auditor']}><ManagementPage /></PrivateRoute>} />
              <Route path="templates" element={<PrivateRoute roles={['admin', 'auditor']}><TemplatesPage /></PrivateRoute>} />
              <Route path="templates/new" element={<PrivateRoute roles={['admin', 'auditor']}><TemplateEditorPage /></PrivateRoute>} />
              <Route path="templates/:id" element={<PrivateRoute roles={['admin', 'auditor']}><TemplateEditorPage /></PrivateRoute>} />
              <Route path="companies" element={<PrivateRoute roles={['admin', 'auditor']}><CompaniesPage /></PrivateRoute>} />
              <Route path="users" element={<PrivateRoute roles={['admin']}><UsersPage /></PrivateRoute>} />
              <Route path="auditor-pool" element={<PrivateRoute roles={['admin', 'auditor']}><AuditorPoolPage /></PrivateRoute>} />
              <Route path="auditor-schedule" element={<PrivateRoute roles={['admin', 'auditor']}><AuditorSchedulePage /></PrivateRoute>} />
              <Route path="assignment-notifications" element={<PrivateRoute roles={['admin', 'auditor']}><AuditorAssignmentNotificationsPage /></PrivateRoute>} />
              <Route path="procedure-workflow" element={<PrivateRoute roles={['admin', 'auditor']}><ProcedureWorkflowPage /></PrivateRoute>} />
              <Route path="audit-plans" element={<PrivateRoute roles={['admin', 'auditor']}><AuditPlansPage /></PrivateRoute>} />
              <Route path="audit-programs" element={<PrivateRoute roles={['admin', 'auditor']}><AuditProgramsPage /></PrivateRoute>} />
              <Route path="audit-reports" element={<PrivateRoute roles={['admin', 'auditor']}><AuditReportsPage /></PrivateRoute>} />
              <Route path="corrective-plans" element={<PrivateRoute roles={['admin', 'auditor']}><CorrectivePlansPage /></PrivateRoute>} />
              <Route path="outgoing-emails" element={<PrivateRoute roles={['admin', 'auditor']}><OutgoingEmailsPage /></PrivateRoute>} />
              <Route path="procedure-control" element={<PrivateRoute roles={['admin', 'auditor']}><ProcedureControlPage /></PrivateRoute>} />
              <Route path="admin/audit-trail" element={<PrivateRoute roles={['admin']}><AdminAuditTrailPage /></PrivateRoute>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </AuthProvider>
  );
}
