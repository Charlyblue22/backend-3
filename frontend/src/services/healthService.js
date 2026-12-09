import api from './api';

/**
 * Consulta GET /api/health/ para comprobar que la API y PostgreSQL/SQLite responden.
 */
export async function verificarSaludApi() {
  const response = await api.get('/health/');
  return response.data;
}
