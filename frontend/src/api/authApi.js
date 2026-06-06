import apiClient from './client'

export const authApi = {
  // POST /auth/login  → { email, password } → TokenResponse
  login: (data) => apiClient.post('/auth/login', data),

  // POST /auth/signup → SignupRequest → TokenResponse
  signup: (data) => apiClient.post('/auth/signup', data),

  // GET  /auth/me  → UserOut
  me: () => apiClient.get('/auth/me'),

  // GET  /auth/users  [admin only] → list[UserOut]
  listUsers: () => apiClient.get('/auth/users'),

  // POST /auth/users  [admin only] → UserCreate → UserOut
  createUser: (data) => apiClient.post('/auth/users', data),
}