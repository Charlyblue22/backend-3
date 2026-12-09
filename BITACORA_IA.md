# BITÁCORA DE USO DE INTELIGENCIA ARTIFICIAL (`BITACORA_IA.md`)

- **Asignatura:** Programación Back End (`TI3041`) — INACAP
- **Caso de negocio:** Sistema de Gestión de Biblioteca (Catálogo, Autores, Préstamos e Inventario)
- **Integrantes del equipo (3):**
  1. *(Completar Nombre Integrante 1)*
  2. *(Completar Nombre Integrante 2)*
  3. *(Completar Nombre Integrante 3)*
- **Repositorio GitHub:** https://github.com/Charlyblue22/backend-3.git
- **API Backend (Render Docker + PostgreSQL):** *(Pegar URL `https://tu-backend.onrender.com`)*
- **Frontend SPA (Vercel / Render Static HTTPS):** *(Pegar URL `https://tu-frontend.vercel.app`)*

---

## Resumen de Arquitectura y Stack Verificado

- **Arquitectura desacoplada:** El Frontend React (SPA) consume la API REST de Django mediante peticiones HTTP/JSON autenticadas con JWT (`Authorization: Bearer <token>`). No existen plantillas HTML acopladas para el usuario final.
- **Backend verificado:** Python `3.14.7` (local) / `python:3.12-slim` (Docker producción), `Django==6.1.4`, `djangorestframework==3.18.3`, `djangorestframework-simplejwt==5.5.1`, `PyJWT==2.15.1`, `django-cors-headers==4.9.0`, `dj-database-url==3.1.2`, `python-dotenv==1.2.4`, `psycopg2-binary==2.9.13`, `gunicorn==27.0.1`, `whitenoise==6.12.0`.
- **Base de datos:** PostgreSQL administrado en Render (`DATABASE_URL` obligatoria cuando `DEBUG=False`; SQLite prohibido explícitamente en `core/settings.py`).
- **Frontend verificado:** `react@^18.3.1`, `react-dom@^18.3.1`, `axios@^1.7.9`, `vite@^6.0.0` (compilado con `vite v6.4.6`).

---

## Entrada #1 — Diseño del Modelo de Datos y Arquitectura Inicial (Fase 1)

### 1. Prompt utilizado (transcripción fiel)
> Actúa como un desarrollador Full-Stack senior y tutor técnico. Me ayudarás a construir una evaluación sumativa de la asignatura Programación Back End (TI3041, INACAP): una arquitectura desacoplada con Django REST (backend) y React JS (frontend), desplegada en Render.com. (...) Caso de negocio: gestión de biblioteca. Equipo: [3]. Entidades principales que imagino: Autor, Libro, Préstamo. Comencemos con la Fase 1: hazme las preguntas mínimas que necesites sobre mi caso de negocio.
> *(Confirmación del estudiante: "confirmo" a PostgreSQL en Render, relación N:M `Autor`-`Libro` y 1:N `Libro`-`Prestamo`, control transaccional de stock y bonificaciones JWT + despliegue estático HTTPS).*

### 2. Posibles errores, sintaxis obsoleta o alucinaciones a verificar
- **Compatibilidad de versiones (Django 6.1.4 / Python 3.14):** El entorno local inicializado utiliza versiones recientes; se verificó en las fases siguientes que `djangorestframework`, `django-cors-headers`, `djangorestframework-simplejwt` y `psycopg2-binary` instalaran y ejecutaran correctamente.
- **Manejo de `ProtectedError`:** Usar `on_delete=models.PROTECT` en `Prestamo.libro` protege la integridad referencial, pero si la vista `DELETE` no captura explícitamente `django.db.models.ProtectedError`, la API devolvería HTTP `500` en lugar de HTTP `400` en JSON.
- **Uso de `default=timezone.localdate` vs `auto_now_add=True`:** Se eligió `default=timezone.localdate` (referencia a la función, sin paréntesis) en `Prestamo.fecha_prestamo` para facilitar la carga de fechas históricas en fixtures sin congelar la fecha al iniciar el servidor.
- **Orden en fixtures JSON:** Al incluir una relación `ManyToManyField` (`Libro.autores`) y una `ForeignKey` (`Prestamo.libro`), las fixtures deben respetar el orden de dependencias (`Autor` -> `Libro` -> `Prestamo`) para pasar `loaddata` en PostgreSQL sin errores de llave foránea.

### 3. Sugerencia de la IA vs. versión corregida/adaptada
*(No hubo código generado en esta fase de diseño; los ajustes derivados de la implementación se detallan en las Entradas #2 a #5).*

### 4. Justificación de arquitectura y flujo de datos
- **Integridad referencial:** Se combinan una relación **N:M** (`Autor` <-> `Libro`, tabla intermedia `biblio_libro_autores`) y una relación **1:N** (`Libro` -> `Prestamo` con `PROTECT`), cubriendo ambas cardinalidades del ORM.
- **Flujo de datos de un préstamo:** `React (formulario validado)` -> `POST /api/prestamos/ (JSON)` -> `PrestamoSerializer (valida fechas y estado)` -> `transaction.atomic() + select_for_update() (verifica stock_disponible > 0 y descuenta 1)` -> `PostgreSQL` -> `Respuesta JSON HTTP 201` (o `HTTP 400` si no hay stock).

---

## Entrada #2 — Implementación de Backend Django REST Framework (Fase 2)

### 1. Prompt utilizado (transcripción fiel)
> confirmo *(aprobando el modelo de datos de la Fase 1 para pasar a la Fase 2: Backend con modelos, serializers, vistas, URLs, fixtures y pruebas).*

### 2. Posibles errores, sintaxis obsoleta o alucinaciones a verificar
- **Longitud y validación de unicidad en `isbn`:** Los validadores automáticos de `ModelSerializer` (`MaxLengthValidator` y `UniqueValidator`) se ejecutan **antes** del método `validate_isbn`, pudiendo rechazar ISBN con guiones o dejar pasar duplicados normalizados hasta SQL.
- **Orden de `CorsMiddleware`:** Debe ir antes de `CommonMiddleware` en `MIDDLEWARE` de `core/settings.py` para interceptar solicitudes preflight `OPTIONS`.
- **Fugas de error `500` en `ProtectedError`:** Sin captura en `biblio/exceptions.py` (`custom_exception_handler`) y `LibroViewSet.destroy`, eliminar un libro con préstamos arrojaría HTTP `500`.
- **Verificación ejecutada:** `manage.py check`, `manage.py makemigrations --check --dry-run`, `manage.py loaddata datos_iniciales.json` (16 objetos instalados) y `manage.py test biblio -v 2` (7/7 pruebas aprobadas inicialmente).

### 3. Sugerencia de la IA vs. versión corregida/adaptada
- **Bug real detectado en `test_crear_libro_nm_y_validaciones_400` al enviar `"isbn": "978-956-11-1002-1"`:**
  - *Sugerencia inicial de la IA:* Declarar `isbn = models.CharField(max_length=13, unique=True)` en `biblio/models.py` y limpiar los guiones dentro de `LibroSerializer.validate_isbn`.
  - *Error observado:* Primero falló con HTTP `400` porque `MaxLengthValidator(13)` rechazaba los `17` caracteres con guiones antes de `validate_isbn`; al ampliar a `max_length=17`, el segundo `POST` con el mismo ISBN con guiones esquivó el `UniqueValidator` nativo y lanzó `sqlite3.IntegrityError: UNIQUE constraint failed: biblio_libro.isbn` (HTTP `500`).
  - *Versión corregida:* Se amplió el campo a `max_length=17` (migración `biblio/migrations/0002_alter_libro_isbn.py`) y se agregó verificación explícita de unicidad en `LibroSerializer.validate_isbn` **después** de quitar guiones y espacios, devolviendo HTTP `400` en JSON limpio.

### 4. Justificación de arquitectura y flujo de datos
- **ViewSets + `DefaultRouter`:** Proveen rutas semánticas RESTful (`/api/autores/`, `/api/libros/`, `/api/prestamos/`) con código conciso y consultas optimizadas (`Count('libros')`, `prefetch_related('autores')`, `select_related('libro')` y `.distinct()` en búsquedas N:M).
- **Acción de negocio dedicada:** `POST /api/prestamos/<id>/devolver/` encapsula el cambio de estado a `DEVUELTO`, registra `fecha_devolucion_real` y repone `+1` a `stock_disponible` dentro de `transaction.atomic()`.

---

## Entrada #3 — Docker, Producción PostgreSQL y Despliegue en Render.com (Fase 3)

### 1. Prompt utilizado (transcripción fiel)
> confimo *(aprobando la Fase 2 para avanzar a la Fase 3: Dockerfile, configuración de producción con PostgreSQL, .env.example, .gitignore y pasos para Render.com).*

### 2. Posibles errores, sintaxis obsoleta o alucinaciones a verificar
- **Saltos de línea CRLF en Windows (`entrypoint.sh`):** Scripts creados en Windows pueden guardar `\r\n`, provocando fallos en contenedores Linux (`exec /app/entrypoint.sh: no such file or directory`). Se agregó `RUN sed -i 's/\r$//' /app/entrypoint.sh` en `Dockerfile`.
- **Sobrescritura de variables por `.env`:** Se usó `load_dotenv(BASE_DIR / '.env', override=False)` en `core/settings.py` para que las variables reales configuradas en Render siempre prevalezcan.
- **Carga repetida de fixtures:** Ejecutar `loaddata` incondicionalmente sobrescribiría cambios de producción; en `entrypoint.sh` solo corre si `LOAD_FIXTURES=true` **y** `not Autor.objects.exists()`.
- **Verificación ejecutada:** `manage.py check`, `manage.py test biblio -v 2` y pruebas reales con `DEBUG=False` sin `DATABASE_URL` y con `DATABASE_URL=sqlite:///db.sqlite3`: en ambos casos Django lanzó `ImproperlyConfigured`. *(Nota: `docker info` reportó que Docker Desktop no estaba iniciado en el PC al momento de la verificación).*

### 3. Sugerencia de la IA vs. versión corregida/adaptada
- **Bloqueo total de SQLite en producción:**
  - *Sugerencia base:* Exigir `DATABASE_URL` cuando `DEBUG=False`.
  - *Versión reforzada:* Se añadió explícitamente `if not DEBUG and not IS_TESTING and DATABASE_URL.lower().startswith('sqlite'): raise ImproperlyConfigured(...)` en `core/settings.py` para impedir incluso una cadena `sqlite:///` puesta por error en Render.

### 4. Justificación de arquitectura y flujo de datos
- **Configuración 12-Factor:** Ningún secreto ni credencial existe en el código; `SECRET_KEY`, `DATABASE_URL`, `DEBUG`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` y `CSRF_TRUSTED_ORIGINS` se inyectan por entorno.
- **Flujo de arranque en Render:** `Docker` (`python:3.12-slim`) -> `entrypoint.sh` ejecuta `migrate --noinput` -> carga inicial idempotente de `datos_iniciales.json` -> `exec gunicorn core.wsgi:application --bind 0.0.0.0:${PORT:-8000}` con `WhiteNoiseMiddleware` sirviendo archivos estáticos.

---

## Entrada #4 — Frontend React JS Modular y Consumo de API (Fase 4)

### 1. Prompt utilizado (transcripción fiel)
> sigue con el paso 3 *(continuando con el requerimiento #3 / Fase 4: Frontend React JS modular con hooks, Axios, CRUD completo en vivo y retroalimentación visual).*

### 2. Posibles errores, sintaxis obsoleta o alucinaciones a verificar
- **Bloqueo de `npm.ps1` en Windows PowerShell:** En sistemas con `ExecutionPolicy` restringida, `npm` falla por firma de scripts; debe usarse `npm.cmd`.
- **Prefijo obligatorio en Vite:** Vite solo expone variables de entorno que empiezan por `VITE_` (`import.meta.env.VITE_API_URL`), a diferencia de `REACT_APP_` en Create React App.
- **Sincronización de inventario entre vistas:** Al crear, editar, devolver o eliminar un préstamo, `PrestamosView` recarga tanto préstamos como libros para que `PrestamoForm` muestre el stock disponible actualizado.
- **Verificación ejecutada:** `npm.cmd --prefix frontend install` (90 paquetes, 0 vulnerabilidades), `npm.cmd --prefix frontend run build` (`vite v6.4.6`, 106 módulos compilados en 815ms) y `manage.py test biblio -v 2`.

### 3. Sugerencia de la IA vs. versión corregida/adaptada
- **Ejecución de comandos npm en PowerShell:**
  - *Sugerencia inicial:* Ejecutar `npm --version` y `npm install` directamente.
  - *Error observado:* PowerShell lanzó `PSSecurityException: UnauthorizedAccess` sobre `C:\Program Files\nodejs\npm.ps1`.
  - *Versión corregida:* Se utilizó `npm.cmd` (`npm.cmd --prefix frontend install` y `npm.cmd --prefix frontend run build`) sin debilitar las políticas de seguridad de Windows.

### 4. Justificación de arquitectura y flujo de datos
- **Capa de servicios desacoplada (`frontend/src/services/`):** Separa la lógica HTTP (`api.js`, `autoresService.js`, `librosService.js`, `prestamosService.js`, `healthService.js`) de los componentes de interfaz (`views/`, `components/forms/`, `components/common/`).
- **Flujo de datos en React:** `Usuario completa Formulario` -> `Validación en cliente` -> `Servicio Axios (VITE_API_URL)` -> `API Django REST` -> `Actualización de estado con useState/useEffect/useCallback` -> `Feedback visual con Spinner, AlertBanner y ConfirmDialog`.

---

## Entrada #5 — Bonificaciones: Autenticación JWT y Despliegue Estático HTTPS (Fase 5)

### 1. Prompt utilizado (transcripción fiel)
> confirmo *(aprobando la Fase 4 para avanzar a la Fase 5: Bonificaciones JWT con djangorestframework-simplejwt + login/interceptor en React y configuración para hosting estático con HTTPS).*

### 2. Posibles errores, sintaxis obsoleta o alucinaciones a verificar
- **Bloqueo de rutas públicas por `IsAuthenticated` global:** Al fijar `DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]`, las vistas `/api/health/` y `/api/auth/register/` deben llevar `@permission_classes([AllowAny])`.
- **Hash seguro de contraseñas:** `RegistroUsuarioSerializer.create` debe usar `User.objects.create_user(...)` para aplicar PBKDF2 y nunca guardar claves en texto plano.
- **Prevención de bucle infinito en interceptor `401`:** `api.js` excluye `/auth/login/` y `/auth/refresh/` y marca `originalRequest._retry = true` antes de intentar renovar el token.
- **Verificación ejecutada:** `manage.py check`, `manage.py test biblio -v 2` (9/9 pruebas OK, incluyendo pruebas `401` sin token y ciclo `register` -> `login` -> `/me` -> `refresh`) y `npm.cmd --prefix frontend run build` (108 módulos compilados en 734ms).

### 3. Sugerencia de la IA vs. versión corregida/adaptada
- **Compatibilidad de mensajes de error entre DRF personalizado y SimpleJWT:**
  - *Situación detectada:* Nuestro `custom_exception_handler` retorna `{ error, detalles, status_code }`, pero `TokenObtainPairView` de SimpleJWT en ciertos errores de autenticación retorna `{ detail: "..." }`.
  - *Versión adaptada:* Se actualizó `extraerMensajeError` en `frontend/src/services/api.js` para leer `data.detail` cuando no existe `data.error`, garantizando alertas claras también en el login.

### 4. Justificación de arquitectura y flujo de datos
- **Autenticación stateless con JWT:** Permite alojar el frontend estático en Vercel/Render Static (HTTPS) y la API en Render Docker (HTTPS) sin dependencias de cookies de sesión entre dominios.
- **Flujo de sesión JWT:** `LoginView` -> `POST /api/auth/login/` -> `SimpleJWT emite access (2h) y refresh (1d)` -> `authService guarda en localStorage y consulta GET /api/auth/me/` -> `Interceptor Axios adjunta Authorization: Bearer <token>` -> `Ante 401 por expiración, renueva con POST /api/auth/refresh/ y reintenta`.

---

## Matriz Final de Evidencias de Verificación

| Verificación | Comando / Acción | Resultado observado |
| :--- | :--- | :--- |
| Chequeo general Django | `.\env\Scripts\python.exe manage.py check` | `System check identified no issues (0 silenced)` |
| Migraciones limpias | `.\env\Scripts\python.exe manage.py makemigrations --check --dry-run` | `No changes detected` |
| Carga de fixtures | `.\env\Scripts\python.exe manage.py loaddata datos_iniciales.json` | `Installed 16 object(s) from 1 fixture(s)` |
| Suite de tests + JWT | `.\env\Scripts\python.exe manage.py test biblio -v 2` | `Ran 9 tests in 6.421s — OK` |
| Regla anti-SQLite prod | `DEBUG=False` + `DATABASE_URL=''` / `'sqlite:///db.sqlite3'` | `ImproperlyConfigured` lanzado al iniciar |
| Build producción React | `npm.cmd --prefix frontend run build` | `108 modules transformed` en `734ms` (`dist/` generado) |
