import axios from 'axios';

// Lee la URL base desde la variable de entorno VITE_API_URL (Vite exige prefijo VITE_).
// Se elimina cualquier barra final redundante para evitar rutas dobles como //api/libros/.
const rawBaseUrl = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

// Claves compartidas con authService.js en localStorage
const ACCESS_KEY = 'biblio_access_token';
const REFRESH_KEY = 'biblio_refresh_token';
const USER_KEY = 'biblio_user';

// Instancia centralizada de Axios que reutilizan todos los servicios de la SPA.
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de petición: adjunta automáticamente "Authorization: Bearer <token>"
// cuando el usuario ha iniciado sesión.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(ACCESS_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor de respuesta: si un endpoint protegido responde 401 (token vencido),
// intenta renovar el access token una vez con POST /auth/refresh/ y reintenta la petición.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const url = originalRequest?.url || '';

    const esRutaAuth = url.includes('/auth/login/') || url.includes('/auth/refresh/');

    if (status === 401 && originalRequest && !originalRequest._retry && !esRutaAuth) {
      const refresh = localStorage.getItem(REFRESH_KEY);
      if (refresh) {
        originalRequest._retry = true;
        try {
          const refreshRes = await axios.post(
            `${API_BASE_URL}/auth/refresh/`,
            { refresh },
            { headers: { 'Content-Type': 'application/json' }, timeout: 15000 }
          );
          const nuevoAccess = refreshRes.data.access;
          localStorage.setItem(ACCESS_KEY, nuevoAccess);
          originalRequest.headers.Authorization = `Bearer ${nuevoAccess}`;
          return api(originalRequest);
        } catch {
          // Si también expiró el refresh token, limpiamos sesión y notificamos a App.jsx
          localStorage.removeItem(ACCESS_KEY);
          localStorage.removeItem(REFRESH_KEY);
          localStorage.removeItem(USER_KEY);
          window.dispatchEvent(new Event('auth:expired'));
        }
      } else {
        localStorage.removeItem(ACCESS_KEY);
        localStorage.removeItem(USER_KEY);
        window.dispatchEvent(new Event('auth:expired'));
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Convierte errores de Axios / Django REST Framework en un mensaje legible en español
 * para mostrarlo directamente en AlertBanner o en formularios.
 * Maneja tanto fallos de red/CORS (sin error.response) como nuestro formato uniforme
 * del backend: { error, detalles, status_code }.
 */
export function extraerMensajeError(error) {
  if (!error.response) {
    return (
      'No se pudo conectar con el servidor API. Verifica que el backend local esté ' +
      'iniciado o que el servicio en Render no esté despertando.'
    );
  }

  const data = error.response.data;
  if (!data) {
    return `Error HTTP ${error.response.status}: No se recibió detalle del servidor.`;
  }

  if (typeof data === 'string') {
    return data;
  }

  // SimpleJWT devuelve { detail: "..." } en errores directos de login/refresh
  if (data.detail && !data.error) {
    return data.detail;
  }

  const mensajePrincipal = data.error || 'Ocurrió un error al procesar la solicitud.';
  const detalles = data.detalles;

  if (!detalles) {
    return mensajePrincipal;
  }

  if (typeof detalles === 'string') {
    return `${mensajePrincipal} ${detalles}`;
  }

  if (Array.isArray(detalles)) {
    return `${mensajePrincipal} ${detalles.join(' ')}`;
  }

  if (typeof detalles === 'object') {
    const lista = Object.entries(detalles).map(([campo, valor]) => {
      const texto = Array.isArray(valor) ? valor.join(', ') : String(valor);
      return campo === 'non_field_errors' || campo === 'detail'
        ? texto
        : `${campo}: ${texto}`;
    });
    return lista.length > 0 ? `${mensajePrincipal} (${lista.join(' | ')})` : mensajePrincipal;
  }

  return mensajePrincipal;
}

export default api;
