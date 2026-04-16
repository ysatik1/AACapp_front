import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || '/api';
const API_TIMEOUT = Number(process.env.REACT_APP_API_TIMEOUT_MS || 45000);
const api = axios.create({
  baseURL: API_BASE,
  timeout: Number.isFinite(API_TIMEOUT) ? API_TIMEOUT : 45000,
  withCredentials: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-CSRF-Token',
});

export function getApiErrorDetail(err) {
  return err?.response?.data?.detail ?? null;
}

export function getApiErrorMessage(err) {
  if (!err) return 'Неизвестная ошибка';
  const detail = getApiErrorDetail(err);
  if (detail) {
    if (Array.isArray(detail)) {
      return detail.map((x) => x.msg || x.detail || JSON.stringify(x)).join('; ');
    }
    if (typeof detail === 'string') return detail;
    if (typeof detail === 'object') {
      if (typeof detail.message === 'string' && detail.message.trim()) return detail.message;
      if (typeof detail.detail === 'string' && detail.detail.trim()) return detail.detail;
    }
  }
  if (err.response?.data?.message) return err.response.data.message;
  if (err.response?.status === 403) return 'Недостаточно прав для выполнения этого действия.';
  if (err.code === 'ECONNABORTED') return 'Сервер отвечает слишком долго. Попробуйте ещё раз.';
  if (err.message === 'Network Error') return 'Нет соединения с сервером.';
  return err.message || 'Ошибка запроса';
}

function dispatchAppEvent(name, detail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }
}

api.interceptors.request.use((cfg) => cfg);


const _responseCache = new Map();
const _inflightCache = new Map();

function stableStringify(value) {
  if (value == null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

function cacheKey(path, params) {
  return `${path}::${stableStringify(params || {})}`;
}

function invalidateCacheByPrefix(prefix) {
  Array.from(_responseCache.keys()).forEach((key) => {
    if (key.startsWith(prefix)) _responseCache.delete(key);
  });
  Array.from(_inflightCache.keys()).forEach((key) => {
    if (key.startsWith(prefix)) _inflightCache.delete(key);
  });
}

function cachedGet(path, params, ttlMs = 15000) {
  const key = cacheKey(path, params);
  const now = Date.now();
  const cached = _responseCache.get(key);
  if (cached && cached.expiresAt > now) {
    return Promise.resolve(cached.response);
  }
  if (_inflightCache.has(key)) return _inflightCache.get(key);
  const request = api.get(path, { params }).then((response) => {
    _responseCache.set(key, { response, expiresAt: Date.now() + ttlMs });
    _inflightCache.delete(key);
    return response;
  }).catch((error) => {
    _inflightCache.delete(key);
    throw error;
  });
  _inflightCache.set(key, request);
  return request;
}

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const status = err.response?.status;
    if (status === 401) {
      localStorage.removeItem('user');
      dispatchAppEvent('app:auth-required', { path: window.location.pathname });
    }
    err.friendlyMessage = getApiErrorMessage(err);
    return Promise.reject(err);
  }
);

export const authApi = {
  login: (username, password) => {
    const form = new FormData();
    form.append('username', username);
    form.append('password', password);
    return api.post('/auth/login', form);
  },
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  questionnaireTemplate: () => api.get('/auth/questionnaire-template'),
  registerCustomer: (data) => api.post('/auth/register/customer', data),
  registerAuditor: (data) => api.post('/auth/register/auditor', data),
  changePassword: (data) => api.post('/auth/change-password', data),
  requestPasswordReset: (data) => api.post('/auth/reset-password/request', data),
  confirmPasswordReset: (data) => api.post('/auth/reset-password/confirm', data),
};

export const auditsApi = {
  list: (options = {}) => cachedGet('/audits/', { detailed: options.detailed ? 1 : undefined }, options.ttlMs || 15000),
  get: (id) => api.get(`/audits/${id}`),
  create: (data) => api.post('/audits/', data).then((res) => { invalidateCacheByPrefix('/audits/'); return res; }),
  update: (id, data) => api.put(`/audits/${id}`, data).then((res) => { invalidateCacheByPrefix('/audits/'); invalidateCacheByPrefix('/workspace/'); return res; }),
  delete: (id) => api.delete(`/audits/${id}`).then((res) => { invalidateCacheByPrefix('/audits/'); invalidateCacheByPrefix('/workspace/'); return res; }),
  submitAnswers: (id, answers) => api.post(`/audits/${id}/answers`, answers),
  saveDrafts: (id, answers) => api.post(`/audits/${id}/drafts`, answers),
  getDrafts: (id) => api.get(`/audits/${id}/drafts`),
  clearDrafts: (id) => api.delete(`/audits/${id}/drafts`),
  setQuestionScope: (id, data) => api.put(`/audits/${id}/question-scope`, data),
  createExtraQuestion: (id, data) => api.post(`/audits/${id}/extra-questions`, data),
  listEditAccessRequests: (id) => api.get(`/audits/${id}/edit-access-requests`),
  requestEditAccess: (id, data) => api.post(`/audits/${id}/request-edit-access`, data || {}),
  approveEditAccess: (id, requestId, data) => api.post(`/audits/${id}/edit-access-requests/${requestId}/approve`, data || {}),
  rejectEditAccess: (id, requestId, data) => api.post(`/audits/${id}/edit-access-requests/${requestId}/reject`, data || {}),
};

export const templatesApi = {
  list: (status, options = {}) => cachedGet('/templates/', status ? { status } : undefined, options.ttlMs || 30000),
  get: (id) => api.get(`/templates/${id}`),
  create: (data) => api.post('/templates/', data).then((res) => { invalidateCacheByPrefix('/templates/'); return res; }),
  update: (id, data) => api.put(`/templates/${id}`, data).then((res) => { invalidateCacheByPrefix('/templates/'); return res; }),
  saveNewCompat: (data, publish = false) => api.put(publish ? '/templates/new/publish' : '/templates/new', data).then((res) => { invalidateCacheByPrefix('/templates/'); return res; }),
  delete: (id) => api.delete(`/templates/${id}`).then((res) => { invalidateCacheByPrefix('/templates/'); return res; }),
  publish: (id) => api.post(`/templates/${id}/publish`).then((res) => { invalidateCacheByPrefix('/templates/'); return res; }),
  downloadExcelTemplate: () => api.get('/templates/excel-template', { responseType: 'blob' }),
  importExcel: (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/templates/import-excel', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const usersApi = {
  list: () => api.get('/users/'),
  create: (data) => api.post('/auth/register', data),
  auditors: (options = {}) => cachedGet('/users/auditors', undefined, options.ttlMs || 30000),
  customers: (options = {}) => cachedGet('/users/customers', undefined, options.ttlMs || 30000),
  update: (id, data) => api.put(`/users/${id}`, data),
  auditorApplications: () => api.get('/users/auditor-applications'),
  approveAuditorApplication: (id) => api.post(`/users/auditor-applications/${id}/approve`),
  rejectAuditorApplication: (id, data) => api.post(`/users/auditor-applications/${id}/reject`, data),
};

export const commentsApi = {
  create: (data) => api.post('/comments/', data),
  delete: (id) => api.delete(`/comments/${id}`),
};

export const reportsApi = {
  pdf: (auditId) => api.get(`/reports/${auditId}/pdf`, { responseType: 'blob' }),
};

export const filesApi = {
  upload: ({ auditId, questionId = null, extraQuestionId = null, file, onUploadProgress }) => {
    const form = new FormData();
    form.append('audit_id', auditId);
    if (questionId != null) form.append('question_id', questionId);
    if (extraQuestionId != null) form.append('extra_question_id', extraQuestionId);
    form.append('file', file);
    return api.post('/files/upload', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
  },
  delete: (id) => api.delete(`/files/${id}`),
};

export const issuesApi = {
  list: (auditId) => api.get('/issues/', { params: auditId ? { audit_id: auditId } : {} }),
  create: (data) => api.post('/issues/', data),
  update: (id, data) => api.put(`/issues/${id}`, data),
  addMessage: (id, data) => api.post(`/issues/${id}/messages`, data),
  delete: (id) => api.delete(`/issues/${id}`),
};

export const requestsApi = {
  list: () => api.get('/requests/'),
  get: (id) => api.get(`/requests/${id}`),
  create: (data) => api.post('/requests/', data),
  update: (id, data) => api.put(`/requests/${id}`, data),
  addMessage: (id, data) => api.post(`/requests/${id}/messages`, data),
  convertToAudit: (id, data) => api.post(`/requests/${id}/convert-to-audit`, data),
};

export const searchApi = {
  query: (q) => api.get('/search/', { params: { q } }),
  savedViews: () => api.get('/search/saved-views'),
  saveView: (data) => api.post('/search/saved-views', data),
};

const sanitizeWorkspaceAuditsParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'all') return;
    if (key === 'auditor_id' || key === 'customer_id') {
      const normalized = typeof value === 'string' ? value.trim() : value;
      if (typeof normalized === 'string' && !/^\d+$/.test(normalized)) return;
      const num = Number(normalized);
      if (!Number.isInteger(num) || Number.isNaN(num) || num <= 0) return;
      cleaned[key] = num;
      return;
    }
    cleaned[key] = value;
  });
  return cleaned;
};

export const workspaceApi = {
  dashboard: () => api.get('/workspace/dashboard'),
  myWork: () => api.get('/workspace/my-work'),
  audits: (params) => api.get('/workspace/audits', { params: sanitizeWorkspaceAuditsParams(params) }),
  franchise: () => api.get('/workspace/franchise'),
  franchisePartner: (companyId) => api.get(`/workspace/franchise/${companyId}`),
  franchiseRegistry: (params) => api.get('/workspace/franchise-registry', { params }),
  management: () => api.get('/workspace/management'),
  auditProcedure: (auditId) => api.get(`/workspace/audits/${auditId}/procedure`),
  generateDocuments: (auditId, data) => api.post(`/workspace/audits/${auditId}/generate-documents`, data),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications/', { params }),
  markRead: (data) => api.post('/notifications/read', data),
  markAllRead: () => api.post('/notifications/read-all'),
};

export const opsApi = {
  dashboardSummary: () => api.get('/ops/dashboard-summary'),
  dashboardAnalytics: (period) =>
    api.get('/ops/dashboard-analytics', { params: period ? { period } : {} }),
  dashboardAnalyticsXlsx: () => api.get('/ops/dashboard-analytics.xlsx', { responseType: 'blob' }),
  auditsXlsx: () => api.get('/ops/audits.xlsx', { responseType: 'blob' }),
  issuesXlsx: () => api.get('/ops/issues.xlsx', { responseType: 'blob' }),
  alertsCenter: () => api.get('/ops/alerts-center'),
  alertsCenterXlsx: () => api.get('/ops/alerts-center.xlsx', { responseType: 'blob' }),
  controlMonitor: () => api.get('/ops/control-monitor'),
  controlMonitorXlsx: () => api.get('/ops/control-monitor.xlsx', { responseType: 'blob' }),
  controlMonitorResync: () => api.post('/ops/control-monitor/resync'),
};

export const companiesApi = {
  list: (options = {}) => cachedGet('/companies/', undefined, options.ttlMs || 30000),
  get: (id) => api.get(`/companies/${id}`),
  create: (data) => api.post('/companies/', data).then((res) => { invalidateCacheByPrefix('/companies/'); return res; }),
  update: (id, data) => api.put(`/companies/${id}`, data).then((res) => { invalidateCacheByPrefix('/companies/'); return res; }),
  delete: (id) => api.delete(`/companies/${id}`).then((res) => { invalidateCacheByPrefix('/companies/'); return res; }),
};

export const auditPlansApi = {
  list: () => api.get('/audit-plans/'),
  get: (id) => api.get(`/audit-plans/${id}`),
  create: (data) => api.post('/audit-plans/', data),
  update: (id, data) => api.put(`/audit-plans/${id}`, data),
  pdf: (id) => api.get(`/audit-plans/${id}/pdf`, { responseType: 'blob' }),
};

export const auditProgramsApi = {
  list: () => api.get('/audit-programs/'),
  get: (id) => api.get(`/audit-programs/${id}`),
  create: (data) => api.post('/audit-programs/', data),
  update: (id, data) => api.put(`/audit-programs/${id}`, data),
  pdf: (id) => api.get(`/audit-programs/${id}/pdf`, { responseType: 'blob' }),
};

export const auditReportsApi = {
  list: () => api.get('/audit-reports/'),
  get: (id) => api.get(`/audit-reports/${id}`),
  create: (data) => api.post('/audit-reports/', data),
  upsert: (data) => api.post('/audit-reports/', data),
  update: (id, data) => api.put(`/audit-reports/${id}`, data),
  pdf: (id) => api.get(`/audit-reports/${id}/pdf`, { responseType: 'blob' }),
};

export const correctivePlansApi = {
  list: () => api.get('/corrective-plans/'),
  get: (id) => api.get(`/corrective-plans/${id}`),
  create: (data) => api.post('/corrective-plans/', data),
  upsert: (data) => api.post('/corrective-plans/', data),
  update: (id, data) => api.put(`/corrective-plans/${id}`, data),
  pdf: (id) => api.get(`/corrective-plans/${id}/pdf`, { responseType: 'blob' }),
};

export const procedureControlApi = {
  list: () => api.get('/procedure-control/'),
  get: (auditId) => api.get(`/procedure-control/${auditId}`),
  create: (data) => api.post('/procedure-control/', data),
  upsert: (data) => api.post('/procedure-control/', data),
};

export const outgoingEmailsApi = {
  list: (status) => api.get('/outgoing-emails/', { params: status ? { status } : {} }),
  queueRequest: (id) => api.post(`/outgoing-emails/queue/request/${id}`),
  queueProgram: (id, target = 'object') =>
    api.post(`/outgoing-emails/queue/program/${id}`, null, { params: { target } }),
  queueReport: (id, target = 'object') =>
    api.post(`/outgoing-emails/queue/report/${id}`, null, { params: { target } }),
  markSent: (id) => api.post(`/outgoing-emails/${id}/mark-sent`),
  markFailed: (id, error) => api.post(`/outgoing-emails/${id}/mark-failed`, { error }),
};

export const procedureWorkflowApi = {
  list: () => api.get('/procedure-workflow/'),
  getByAudit: (auditId) => api.get(`/procedure-workflow/audit/${auditId}`),
  saveByAudit: (auditId, data) => api.post(`/procedure-workflow/audit/${auditId}`, data),
};

/* -------- Франчайзи -------- */

export const franchiseProfilesApi = {
  list: () => api.get('/franchise-profiles/'),
  get: (id) => api.get(`/franchise-profiles/${id}`),
  create: (data) => api.post('/franchise-profiles/', data),
  upsert: (data) => api.post('/franchise-profiles/', data),
  update: (id, data) => api.put(`/franchise-profiles/${id}`, data),
  delete: (id) => api.delete(`/franchise-profiles/${id}`),
};

export const franchiseAuditsApi = {
  list: () => api.get('/franchise-audits/'),
  get: (id) => api.get(`/franchise-audits/${id}`),
  create: (data) => api.post('/franchise-audits/', data),
  upsert: (data) => api.post('/franchise-audits/', data),
  update: (id, data) => api.put(`/franchise-audits/${id}`, data),
  delete: (id) => api.delete(`/franchise-audits/${id}`),
  createAudit: (data) => api.post('/franchise-audits/create-audit', data),
};

export const franchiseNoticesApi = {
  list: () => api.get('/franchise-notices/'),
  get: (id) => api.get(`/franchise-notices/${id}`),
  upsert: (data) => api.post('/franchise-notices/', data),
  pdf: (id) => api.get(`/franchise-notices/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-notices/${id}`),
};

export const franchiseInterviewsApi = {
  list: () => api.get('/franchise-interviews/'),
  get: (id) => api.get(`/franchise-interviews/${id}`),
  create: (data) => api.post('/franchise-interviews/', data),
  pdf: (id) => api.get(`/franchise-interviews/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-interviews/${id}`),
};

export const franchiseActsApi = {
  list: () => api.get('/franchise-acts/'),
  get: (id) => api.get(`/franchise-acts/${id}`),
  upsert: (data) => api.post('/franchise-acts/', data),
  pdf: (id) => api.get(`/franchise-acts/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-acts/${id}`),
};

export const franchisePrescriptionsApi = {
  list: () => api.get('/franchise-prescriptions/'),
  get: (id) => api.get(`/franchise-prescriptions/${id}`),
  upsert: (data) => api.post('/franchise-prescriptions/', data),
  pdf: (id) => api.get(`/franchise-prescriptions/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-prescriptions/${id}`),
};


export const franchiseProgramsApi = {
  list: () => api.get('/franchise-programs/'),
  get: (id) => api.get(`/franchise-programs/${id}`),
  upsert: (data) => api.post('/franchise-programs/', data),
  pdf: (id) => api.get(`/franchise-programs/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-programs/${id}`),
};

export const franchiseObjectionsApi = {
  list: (params) => api.get('/franchise-objections/', { params }),
  get: (id) => api.get(`/franchise-objections/${id}`),
  create: (data) => api.post('/franchise-objections/', data),
  review: (id, data) => api.post(`/franchise-objections/${id}/review`, data),
  pdf: (id) => api.get(`/franchise-objections/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-objections/${id}`),
};

export const franchiseOrdersApi = {
  list: () => api.get('/franchise-orders/'),
  get: (id) => api.get(`/franchise-orders/${id}`),
  upsert: (data) => api.post('/franchise-orders/', data),
  pdf: (id) => api.get(`/franchise-orders/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-orders/${id}`),
};

export const franchiseAnnualPlansApi = {
  list: () => api.get('/franchise-annual-plans/'),
  get: (id) => api.get(`/franchise-annual-plans/${id}`),
  upsert: (data) => api.post('/franchise-annual-plans/', data),
  pdf: (id) => api.get(`/franchise-annual-plans/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-annual-plans/${id}`),
};

export const franchiseMeetingsApi = {
  list: (params) => api.get('/franchise-meetings/', { params }),
  create: (data) => api.post('/franchise-meetings/', data),
  update: (id, data) => api.put(`/franchise-meetings/${id}`, data),
  pdf: (id) => api.get(`/franchise-meetings/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-meetings/${id}`),
};

export const franchiseRemediationReportsApi = {
  list: () => api.get('/franchise-remediation-reports/'),
  upsert: (data) => api.post('/franchise-remediation-reports/', data),
  pdf: (id) => api.get(`/franchise-remediation-reports/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-remediation-reports/${id}`),
};

export const franchiseClosureRegistryApi = {
  list: () => api.get('/franchise-closure-registry/'),
  upsert: (data) => api.post('/franchise-closure-registry/', data),
  pdf: (id) => api.get(`/franchise-closure-registry/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-closure-registry/${id}`),
};

export const franchiseDeliveryApi = {
  list: () => api.get('/franchise-delivery/'),
  create: (data) => api.post('/franchise-delivery/', data),
  confirm: (id, data) => api.post(`/franchise-delivery/${id}/confirm`, data || {}),
  resend: (id, data) => api.post(`/franchise-delivery/${id}/resend`, data || {}),
  pdf: (id) => api.get(`/franchise-delivery/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-delivery/${id}`),
};

export const franchiseClosuresApi = {
  list: () => api.get('/franchise-closures/'),
  upsert: (data) => api.post('/franchise-closures/', data),
  pdf: (id) => api.get(`/franchise-closures/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-closures/${id}`),
};

export const franchiseAttachmentsApi = {
  list: () => api.get('/franchise-attachments/'),
  create: (data) => api.post('/franchise-attachments/', data),
  upload: ({ audit_id, entity_type, entity_id, note, file_kind, file }) => {
    const form = new FormData();
    form.append('audit_id', audit_id);
    form.append('entity_type', entity_type);
    form.append('entity_id', entity_id);
    if (note) form.append('note', note);
    if (file_kind) form.append('file_kind', file_kind);
    form.append('file', file);
    return api.post('/franchise-attachments/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  download: (id) => api.get(`/franchise-attachments/${id}/download`, { responseType: 'blob' }),
  pdf: (id) => api.get(`/franchise-attachments/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-attachments/${id}`),
};

export const franchiseEscalationsApi = {
  list: () => api.get('/franchise-escalations/'),
  create: (data) => api.post('/franchise-escalations/', data),
  pdf: (id) => api.get(`/franchise-escalations/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-escalations/${id}`),
};

export const franchiseRatingHistoryApi = {
  list: () => api.get('/franchise-rating-history/'),
  create: (data) => api.post('/franchise-rating-history/', data),
  pdf: (id) => api.get(`/franchise-rating-history/${id}/pdf`, { responseType: 'blob' }),
  delete: (id) => api.delete(`/franchise-rating-history/${id}`),
};


export const franchiseNotificationsApi = {
  list: (params) => api.get('/franchise-notifications/', { params }),
  resolve: (id) => api.post(`/franchise-notifications/${id}/resolve`),
  exportXlsx: () => api.get('/franchise-notifications/export.xlsx', { responseType: 'blob' }),
};

export const franchiseReportsApi = {
  summaryXlsx: () => api.get('/franchise-reports/summary.xlsx', { responseType: 'blob' }),
  summaryPdf: () => api.get('/franchise-reports/summary.pdf', { responseType: 'blob' }),
};

export const franchiseDocumentSearchApi = {
  search: (params) => api.get('/search/franchise-documents', { params }),
};

export const correctiveActionsApi = {
  list: (params) => api.get('/corrective-actions/', { params }),
  get: (id) => api.get(`/corrective-actions/${id}`),
  create: (data) => api.post('/corrective-actions/', data),
  update: (id, data) => api.put(`/corrective-actions/${id}`, data),
};

export const auditorPoolApi = {
  list: (params) => api.get('/auditor-pool/', { params }),
  getProfile: (userId) => api.get(`/auditor-pool/${userId}`),
  updateProfile: (userId, data) => api.put(`/auditor-pool/${userId}`, data),
  setAvailability: (userId, data) => api.post(`/auditor-pool/${userId}/availability`, data),
  applyToAudit: (auditId, data) => api.post(`/auditor-pool/apply/${auditId}`, data),
  schedule: (params) => api.get('/auditor-pool/schedule', { params, paramsSerializer: { indexes: null } }),
};

// Audit assignments: admin assigns auditors; auditors accept/decline
export const auditAssignmentsApi = {
  // List assignments for a given audit (returns list of {id, auditor_user_id, auditor_name, status, note, response_note})
  list: (auditId) => api.get(`/audits/${auditId}/assignments`),

  // Admin assigns auditors to an audit
  // data: { auditor_user_ids: number[], note?: string }
  assign: (auditId, data) => api.post(`/audits/${auditId}/assign`, data),

  // Auditor responds to an assignment invitation
  // data: { action: 'accept' | 'decline', note?: string }
  respond: (assignmentId, data) => api.post(`/audit-assignments/${assignmentId}/respond`, data),

  // Current user's assignment notifications
  myNotifications: () => api.get('/audit-assignments/my-notifications'),

  // Count of pending notifications for badge
  myPendingCount: () => api.get('/audit-assignments/my-pending-count'),
};

export default api;


export const auditArchiveApi = {
  list: () => api.get('/audit-archive/'),
  getByAudit: (auditId) => api.get(`/audit-archive/audits/${auditId}`),
  archive: (auditId, data) => api.post(`/audit-archive/audits/${auditId}/archive`, data || {}),
  unarchive: (auditId, data) => api.post(`/audit-archive/audits/${auditId}/unarchive`, data || {}),
  legalHold: (auditId, data) => api.post(`/audit-archive/audits/${auditId}/legal-hold`, data || {}),
  syncAll: () => api.post('/audit-archive/sync-all'),
};
