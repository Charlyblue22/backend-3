import React from 'react';

const TABS = [
  { id: 'dashboard', label: 'Inicio' },
  { id: 'autores', label: 'Autores' },
  { id: 'libros', label: 'Libros' },
  { id: 'prestamos', label: 'Préstamos' },
];

/**
 * Barra de navegación SPA que muestra las pestañas, el estado de la API (/api/health/),
 * el usuario autenticado vía JWT y el botón para cerrar sesión.
 */
function Navbar({ activeTab, onChangeTab, apiStatus, user, onLogout }) {
  return (
    <header className="navbar">
      <div className="navbar-brand">
        <div>
          <h1 className="navbar-title">Biblioteca TI3041</h1>
          <span className="navbar-subtitle">Django REST + JWT + React</span>
        </div>
      </div>

      <nav className="navbar-links" aria-label="Navegación principal">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`nav-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => onChangeTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="navbar-user">
        <div
          className={`api-status-pill ${
            apiStatus.online === true ? 'online' : apiStatus.online === false ? 'offline' : ''
          }`}
          title={apiStatus.detail}
        >
          {apiStatus.online === null && 'Verificando API...'}
          {apiStatus.online === true && `API OK (${apiStatus.engine})`}
          {apiStatus.online === false && 'API desconectada'}
        </div>

        {user && (
          <>
            <span className="user-badge" title={user.email || user.username}>
              {user.username}
            </span>
            <button
              type="button"
              className="nav-btn"
              style={{ borderColor: 'rgba(255,255,255,0.25)' }}
              onClick={onLogout}
            >
              Cerrar sesión
            </button>
          </>
        )}
      </div>
    </header>
  );
}

export default Navbar;
