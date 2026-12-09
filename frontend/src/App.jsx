import React, { useEffect, useState } from 'react';
import Spinner from './components/common/Spinner';
import Navbar from './components/layout/Navbar';
import api, { API_BASE_URL, extraerMensajeError } from './services/api';
import {
  limpiarSesion,
  obtenerAccessToken,
  obtenerPerfil,
  obtenerUsuarioGuardado,
} from './services/authService';
import { verificarSaludApi } from './services/healthService';
import AutoresView from './views/AutoresView';
import DashboardView from './views/DashboardView';
import LibrosView from './views/LibrosView';
import LoginView from './views/LoginView';
import PrestamosView from './views/PrestamosView';

/**
 * Componente raíz de la SPA React:
 * - Verifica salud del backend (/api/health/).
 * - Valida la sesión JWT almacenada en localStorage (/api/auth/me/).
 * - Si no hay sesión válida muestra LoginView; si está autenticado muestra el sistema CRUD.
 */
function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [user, setUser] = useState(() => obtenerUsuarioGuardado());
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(obtenerAccessToken()));
  const [authNotice, setAuthNotice] = useState('');
  const [apiStatus, setApiStatus] = useState({
    online: null,
    engine: '',
    detail: API_BASE_URL,
  });

  useEffect(() => {
    let mounted = true;

    async function inicializar() {
      try {
        const data = await verificarSaludApi();
        if (mounted) {
          setApiStatus({
            online: data.status === 'ok',
            engine: data.engine || 'BD',
            detail: `Conectado a ${API_BASE_URL}`,
          });
        }
      } catch (err) {
        if (mounted) {
          setApiStatus({
            online: false,
            engine: '',
            detail: extraerMensajeError(err),
          });
        }
      }

      if (obtenerAccessToken()) {
        try {
          const perfil = await obtenerPerfil(api);
          if (mounted) setUser(perfil);
        } catch {
          limpiarSesion();
          if (mounted) setUser(null);
        } finally {
          if (mounted) setCheckingAuth(false);
        }
      } else {
        if (mounted) setCheckingAuth(false);
      }
    }

    inicializar();

    const handleSessionExpired = () => {
      setUser(null);
      setAuthNotice('Tu sesión expiró. Inicia sesión nuevamente.');
    };

    window.addEventListener('auth:expired', handleSessionExpired);
    return () => {
      mounted = false;
      window.removeEventListener('auth:expired', handleSessionExpired);
    };
  }, []);

  const handleLogout = () => {
    limpiarSesion();
    setUser(null);
    setActiveTab('dashboard');
    setAuthNotice('');
  };

  if (checkingAuth) {
    return (
      <div className="auth-wrapper">
        <Spinner message="Verificando sesión JWT..." />
      </div>
    );
  }

  if (!user) {
    return (
      <LoginView
        apiStatus={apiStatus}
        initialMessage={authNotice}
        onAuthSuccess={(perfil) => {
          setUser(perfil);
          setAuthNotice('');
        }}
      />
    );
  }

  return (
    <div>
      <Navbar
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        apiStatus={apiStatus}
        user={user}
        onLogout={handleLogout}
      />

      <main className="main-container">
        {activeTab === 'dashboard' && <DashboardView onNavigate={setActiveTab} />}
        {activeTab === 'autores' && <AutoresView />}
        {activeTab === 'libros' && <LibrosView />}
        {activeTab === 'prestamos' && <PrestamosView />}
      </main>
    </div>
  );
}

export default App;
