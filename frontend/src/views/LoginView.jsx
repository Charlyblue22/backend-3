import React, { useState } from 'react';
import AlertBanner from '../components/common/AlertBanner';
import { extraerMensajeError } from '../services/api';
import { login, registrarUsuario } from '../services/authService';

/**
 * Pantalla de autenticación JWT con pestañas para Iniciar Sesión y Crear Cuenta.
 * Al autenticar correctamente entrega el perfil del usuario a App.jsx.
 */
function LoginView({ apiStatus, onAuthSuccess, initialMessage = '' }) {
  const [modo, setModo] = useState('login');
  const [submitting, setSubmitting] = useState(false);
  const [alert, setAlert] = useState({
    type: initialMessage ? 'warning' : '',
    message: initialMessage,
  });

  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [regForm, setRegForm] = useState({
    username: '',
    email: '',
    first_name: '',
    last_name: '',
    password: '',
  });

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginForm.username.trim() || !loginForm.password) {
      setAlert({ type: 'error', message: 'Ingresa usuario y contraseña.' });
      return;
    }

    setSubmitting(true);
    setAlert({ type: '', message: '' });
    try {
      const user = await login(loginForm.username.trim(), loginForm.password);
      onAuthSuccess(user);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (!regForm.username.trim() || regForm.password.length < 8) {
      setAlert({
        type: 'error',
        message: 'El usuario es obligatorio y la contraseña debe tener al menos 8 caracteres.',
      });
      return;
    }

    setSubmitting(true);
    setAlert({ type: '', message: '' });
    try {
      await registrarUsuario({
        username: regForm.username.trim(),
        email: regForm.email.trim(),
        first_name: regForm.first_name.trim(),
        last_name: regForm.last_name.trim(),
        password: regForm.password,
      });

      // Inicia sesión automáticamente tras registrar la cuenta para agilizar la experiencia
      const user = await login(regForm.username.trim(), regForm.password);
      onAuthSuccess(user);
    } catch (err) {
      setAlert({ type: 'error', message: extraerMensajeError(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Biblioteca TI3041</h1>
            <span
              className={`api-status-pill ${
                apiStatus.online === true
                  ? 'online'
                  : apiStatus.online === false
                  ? 'offline'
                  : ''
              }`}
              style={{ color: apiStatus.online ? '#15803d' : '#b91c1c', background: '#f1f5f9' }}
            >
              {apiStatus.online === null && 'Verificando API...'}
              {apiStatus.online === true && `API OK (${apiStatus.engine})`}
              {apiStatus.online === false && 'API desconectada'}
            </span>
          </div>
          <p style={{ margin: '0.35rem 0 0', color: '#64748b', fontSize: '0.9rem' }}>
            Acceso protegido con JSON Web Tokens (Authorization: Bearer).
          </p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${modo === 'login' ? 'active' : ''}`}
            onClick={() => {
              setModo('login');
              setAlert({ type: '', message: '' });
            }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={`auth-tab ${modo === 'register' ? 'active' : ''}`}
            onClick={() => {
              setModo('register');
              setAlert({ type: '', message: '' });
            }}
          >
            Crear cuenta
          </button>
        </div>

        <AlertBanner
          type={alert.type}
          message={alert.message}
          onClose={() => setAlert({ type: '', message: '' })}
        />

        {modo === 'login' ? (
          <form onSubmit={handleLoginSubmit} noValidate>
            <div className="form-group" style={{ marginBottom: '0.85rem' }}>
              <label htmlFor="login-user">Usuario</label>
              <input
                id="login-user"
                value={loginForm.username}
                onChange={(e) =>
                  setLoginForm((prev) => ({ ...prev, username: e.target.value }))
                }
                placeholder="Ej. bibliotecario"
                autoComplete="username"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="login-pass">Contraseña</label>
              <input
                id="login-pass"
                type="password"
                value={loginForm.password}
                onChange={(e) =>
                  setLoginForm((prev) => ({ ...prev, password: e.target.value }))
                }
                placeholder="••••••••"
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Autenticando...' : 'Ingresar con JWT'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} noValidate>
            <div className="form-grid">
              <div className="form-group full-width">
                <label htmlFor="reg-user">Nombre de usuario *</label>
                <input
                  id="reg-user"
                  value={regForm.username}
                  onChange={(e) =>
                    setRegForm((prev) => ({ ...prev, username: e.target.value }))
                  }
                  placeholder="Sin espacios (ej. carlos_inacap)"
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-nombre">Nombre</label>
                <input
                  id="reg-nombre"
                  value={regForm.first_name}
                  onChange={(e) =>
                    setRegForm((prev) => ({ ...prev, first_name: e.target.value }))
                  }
                />
              </div>

              <div className="form-group">
                <label htmlFor="reg-apellido">Apellido</label>
                <input
                  id="reg-apellido"
                  value={regForm.last_name}
                  onChange={(e) =>
                    setRegForm((prev) => ({ ...prev, last_name: e.target.value }))
                  }
                />
              </div>

              <div className="form-group full-width">
                <label htmlFor="reg-email">Correo electrónico</label>
                <input
                  id="reg-email"
                  type="email"
                  value={regForm.email}
                  onChange={(e) =>
                    setRegForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="correo@inacapmail.cl"
                />
              </div>

              <div className="form-group full-width">
                <label htmlFor="reg-pass">Contraseña (mínimo 8 caracteres) *</label>
                <input
                  id="reg-pass"
                  type="password"
                  value={regForm.password}
                  onChange={(e) =>
                    setRegForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1rem' }}
              disabled={submitting}
            >
              {submitting ? 'Creando cuenta...' : 'Registrarme e ingresar'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default LoginView;
