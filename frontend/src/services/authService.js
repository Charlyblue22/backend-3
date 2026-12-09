import axios from 'axios';
import { API_BASE_URL } from './api';

const ACCESS_KEY = 'biblio_access_token';
const REFRESH_KEY = 'biblio_refresh_token';
const USER_KEY = 'biblio_user';

export function obtenerAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || '';
}

export function obtenerRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

export function obtenerUsuarioGuardado() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function guardarSesion({ access, refresh, user }) {
  if (access) localStorage.setItem(ACCESS_KEY, access);
  if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function limpiarSesion() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
}

/**
 * Inicia sesión contra POST /api/auth/login/, almacena los tokens JWT
 * en localStorage y consulta GET /api/auth/me/ para obtener el perfil.
 */
export async function login(username, password) {
  const resToken = await axios.post(
    `${API_BASE_URL}/auth/login/`,
    { username, password },
    { headers: { 'Content-Type': 'application/json' }, timeout: 15000 }
  );

  const { access, refresh } = resToken.data;
  guardarSesion({ access, refresh });

  const resMe = await axios.get(`${API_BASE_URL}/auth/me/`, {
    headers: { Authorization: `Bearer ${access}` },
    timeout: 15000,
  });

  guardarSesion({ access, refresh, user: resMe.data });
  return resMe.data;
}

/**
 * Registra una cuenta nueva en POST /api/auth/register/.
 */
export async function registrarUsuario(payload) {
  const res = await axios.post(`${API_BASE_URL}/auth/register/`, payload, {
    headers: { 'Content-Type': 'application/json' },
    timeout: 15000,
  });
  return res.data;
}

/**
 * Valida el token guardado consultando GET /api/auth/me/ (pasa por interceptor Axios).
 */
export async function obtenerPerfil(apiInstance) {
  const res = await apiInstance.get('/auth/me/');
  guardarSesion({ user: res.data });
  return res.data;
}
