import axios from 'axios'
import useAuthStore from '../store/authStore.js'
import { clearSession, saveSession } from '../utils/authStorage.js'

// Same-origin by default: the dev server (vite.config.js) and Vercel (vercel.json)
// proxy /api to the backend, so auth cookies are first-party and survive browsers
// that block third-party cookies (incognito, Safari).
const BASE = import.meta.env.VITE_API_URL || '/api'

const api = axios.create({
  baseURL: BASE,
  withCredentials: true,
})



let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error)
    } else {
      prom.resolve(token)
    }
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Don't retry auth request endpoints directly to avoid infinite loop
      if (
        originalRequest.url?.includes('/auth/login') ||
        originalRequest.url?.includes('/auth/signup') ||
        originalRequest.url?.includes('/auth/refresh')
      ) {
        useAuthStore.getState().clearAuth()
        clearSession()
        return Promise.reject(error)
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`
            return api(originalRequest)
          })
          .catch((err) => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        
        const { data } = await axios.post(
          `${BASE}/auth/refresh`,
          {}, // Empty body: browser sends httpOnly refreshToken cookie automatically
          { withCredentials: true }
        )
        

        useAuthStore.getState().setAuth(data.user)
        saveSession(data.user)
        processQueue(null)
        isRefreshing = false
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError)
        isRefreshing = false
        useAuthStore.getState().clearAuth()
        clearSession()
        window.location.href = '/login'
        return Promise.reject(refreshError)
      }

    }

    return Promise.reject(error)
  }
)

export default api
export { BASE }

