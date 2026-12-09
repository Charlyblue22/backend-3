import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuración de Vite para la SPA React:
// - Plugin oficial de React (JSX y Fast Refresh).
// - Puerto 5173 alineado con CORS_ALLOWED_ORIGINS del backend Django.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
  },
});
