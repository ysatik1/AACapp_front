import axios from 'axios';

const API_BASE = process.env.REACT_APP_API_URL || '/api';
const api = axios.create({ baseURL: API_BASE, timeout: 30000 });

export function getApiErrorMessage(err) {
  if (!err) return 'Неизвестная ошибка';
  if (err.response?.data?.detail) {
    const detail = err.response.data.detail;
    if (Array.isArray(detail)) return detail.map((x) => x.msg || x.detail || JSON.stringify(x)).join('; ');
    if (typeof detail === 'string') return detail;
  }
  if (err.response?.data?.message) return err.response.data.message;
  if (err.code === 'ECONNABORTED') return 'Сервер отвечает слишком долго. Попробуйте ещё раз.';
  if (err.message === 'Network Error') return 'Нет соединения с сервером.';
  return err.message || 'Ошибка запроса';
}

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.includes('/login')) window.location.href = '/login';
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
  questionnaireTemplate: () => api.get('/auth/questionnaire-template'),
  registerCustomer: (data) => api.post('/auth/register/customer', data),
  registerAuditor: (data) => api.post('/auth/register/auditor', data),
  registerAnalyst: (data) => api.post('/auth/register/analyst', data),
  changePassword: (data) => api.post('/auth/change-password', data),
  requestPasswordReset: (data) => api.post('/auth/reset-password/request', data),
  confirmPasswordReset: (data) => api.post('/auth/reset-password/confirm', data),
};

export const auditsApi = {
  list: () => api.get('/audits/'),
  get: id => api.get(`/audits/${id}`),
  create: data => api.post('/audits/', data),
  update: (id, data) => api.put(`/audits/${id}`, data),
  delete: id => api.delete(`/audits/${id}`),
  submitAnswers: (id, answers) => api.post(`/audits/${id}/answers`, answers),
  saveDrafts: (id, answers) => api.post(`/audits/${id}/drafts`, answers),
  getDrafts: (id) => api.get(`/audits/${id}/drafts`),
  clearDrafts: (id) => api.delete(`/audits/${id}/drafts`),
  setQuestionScope: (id, data) => api.put(`/audits/${id}/question-scope`, data),
  createExtraQuestion: (id, data) => api.post(`/audits/${id}/extra-questions`, data),
};

export const templatesApi = {
  list: (status) => api.get('/templates/', { params: status ? { status } : {} }),
  get: id => api.get(`/templates/${id}`),
  create: data => api.post('/templates/', data),
  update: (id, data) => api.put(`/templates/${id}`, data),
  delete: id => api.delete(`/templates/${id}`),
  publish: id => api.post(`/templates/${id}/publish`),
  downloadExcelTemplate: () => api.get('/templates/excel-template', { responseType: 'blob' }),
  importExcel: (file) => {
    const form = new FormData();
    form.append('file', file);
    return api.post('/templates/import-excel', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
};

export const usersApi = {
  list: () => api.get('/users/'),
  create: (data) => api.post('/auth/register', data),
  auditors: () => api.get('/users/auditors'),
  customers: () => api.get('/users/customers'),
  update: (id, data) => api.put(`/users/${id}`, data),
  auditorApplications: () => api.get('/users/auditor-applications'),
  approveAuditorApplication: (id) => api.post(`/users/auditor-applications/${id}/approve`),
  rejectAuditorApplication: (id, data) => api.post(`/users/auditor-applications/${id}/reject`, data),
};

export const commentsApi = {
  create: data => api.post('/comments/', data),
  delete: id => api.delete(`/comments/${id}`),
};

export const reportsApi = {
  pdf: auditId => api.get(`/reports/${auditId}/pdf`, { responseType: 'blob' }),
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
  delete: id => api.delete(`/files/${id}`),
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

export default api;


export const searchApi = {
  query: (q) => api.get('/search/', { params: { q } }),
  savedViews: () => api.get('/search/saved-views'),
  saveView: (data) => api.post('/search/saved-views', data),
};

export const opsApi = {
  dashboardSummary: () => api.get('/ops/dashboard-summary'),
  auditsXlsx: () => api.get('/ops/audits.xlsx', { responseType: 'blob' }),
};
