import { apiClient } from './client';

/**
 * Kontrak endpoint REST API backend 4SPACE (100% sinkron dengan src/app/api/*).
 */

export const authApi = {
  login: (credentials) =>
    apiClient.post('/api/auth/login', credentials, { skipAuthRedirect: true }),
  register: (payload) =>
    apiClient.post('/api/auth/register', payload, { skipAuthRedirect: true }),
  logout: () => apiClient.post('/api/auth/logout', undefined, { skipAuthRedirect: true }),
  me: (options = {}) => apiClient.get('/api/auth/me', options),
};

export const publicHotelApi = {
  overview: (params) =>
    apiClient.get('/api/public/hotel-overview', { params, skipAuthRedirect: true }),
};

export const dashboardApi = {
  get: () => apiClient.get('/api/dashboard'),
};

export const availabilityApi = {
  check: (params) => apiClient.get('/api/availability', { params }),
};

export const reservationsApi = {
  list: (params) => apiClient.get('/api/reservations', { params }),
  get: (id) => apiClient.get(`/api/reservations/${id}`),
  create: (payload) => apiClient.post('/api/reservations', payload),
  update: (id, payload) => apiClient.put(`/api/reservations/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/reservations/${id}`),
  validateBooking: (id, payload) => apiClient.post(`/api/reservations/${id}/validate-booking`, payload),
  requestCheckIn: (id) => apiClient.post(`/api/reservations/${id}/request-check-in`),
  requestCheckOut: (id) => apiClient.post(`/api/reservations/${id}/request-check-out`),
  checkIn: (id, payload) => apiClient.post(`/api/reservations/${id}/check-in`, payload),
  checkOut: (id, payload) => apiClient.post(`/api/reservations/${id}/check-out`, payload),
  cancel: (id, payload) => apiClient.post(`/api/reservations/${id}/cancel`, payload),
};

export const paymentsApi = {
  list: (params) => apiClient.get('/api/payments', { params }),
  create: (payload) => apiClient.post('/api/payments', payload),
  validate: (id, payload) => apiClient.post(`/api/payments/${id}/validate`, payload),
};

export const guestsApi = {
  list: (params) => apiClient.get('/api/guests', { params }),
  get: (id) => apiClient.get(`/api/guests/${id}`),
  create: (payload) => apiClient.post('/api/guests', payload),
  update: (id, payload) => apiClient.put(`/api/guests/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/guests/${id}`),
};

export const roomsApi = {
  list: (params) => apiClient.get('/api/rooms', { params }),
  get: (id) => apiClient.get(`/api/rooms/${id}`),
  create: (payload) => apiClient.post('/api/rooms', payload),
  update: (id, payload) => apiClient.put(`/api/rooms/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/rooms/${id}`),
};

export const roomTypesApi = {
  list: () => apiClient.get('/api/room-types'),
  get: (id) => apiClient.get(`/api/room-types/${id}`),
  create: (payload) => apiClient.post('/api/room-types', payload),
  update: (id, payload) => apiClient.put(`/api/room-types/${id}`, payload),
  remove: (id) => apiClient.delete(`/api/room-types/${id}`),
};

export const usersApi = {
  list: (params) => apiClient.get('/api/users', { params }),
  get: (id) => apiClient.get(`/api/users/${id}`),
  create: (payload) => apiClient.post('/api/users', payload),
  update: (id, payload) => apiClient.put(`/api/users/${id}`, payload),
};

export const reportsApi = {
  get: (params) => apiClient.get('/api/reports', { params }),
};
