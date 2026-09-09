import api from './axios';

export const authAPI = {
  login:         (data)  => api.post('/auth/login', data),
  register:      (data)  => api.post('/auth/register', data),
  getMe:         ()      => api.get('/auth/me'),
  updateProfile: (data)  => api.put('/auth/profile', data),
};

export const resumeAPI = {
  upload:   (formData) => api.post('/resumes/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  getAll:   (params)   => api.get('/resumes', { params }),
  getOne:   (id)       => api.get(`/resumes/${id}`),
  delete:   (id)       => api.delete(`/resumes/${id}`),
  rescore:  (id, data) => api.post(`/resumes/${id}/rescore`, data),
};

export const candidateAPI = {
  getAll:         (params) => api.get('/candidates', { params }),
  getOne:         (id)     => api.get(`/candidates/${id}`),
  update:         (id, data) => api.put(`/candidates/${id}`, data),
  delete:         (id)     => api.delete(`/candidates/${id}`),
  getTop:         (params) => api.get('/candidates/top', { params }),
  bulkStatus:     (data)   => api.post('/candidates/bulk-status', data),
};

export const screeningAPI = {
  screen:       (candidateId, data) => api.post(`/screening/screen/${candidateId}`, data),
  batchScreen:  (data)              => api.post('/screening/batch', data),
  getTemplates: ()                  => api.get('/screening/templates'),
};

export const analyticsAPI = {
  getDashboard: () => api.get('/analytics/dashboard'),
  getSkills:    () => api.get('/analytics/skills'),
  getPipeline:  () => api.get('/analytics/pipeline'),
};

export const reportAPI = {
  generate: (data) => api.post('/reports', data),
  getAll:   ()     => api.get('/reports'),
  getOne:   (id)   => api.get(`/reports/${id}`),
  delete:   (id)   => api.delete(`/reports/${id}`),
};

export const adminAPI = {
  getStats:    ()        => api.get('/admin/stats'),
  getUsers:    ()        => api.get('/admin/users'),
  createUser:  (data)    => api.post('/admin/users', data),
  updateUser:  (id,data) => api.put(`/admin/users/${id}`, data),
  deleteUser:  (id)      => api.delete(`/admin/users/${id}`),
};
