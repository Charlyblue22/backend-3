# GUÍA DE DEFENSA PRESENCIAL (TI3041 — INACAP)

- **Duración objetivo:** 7 a 10 minutos
- **Equipo:** 3 integrantes
- **Proyecto:** Sistema de Gestión de Biblioteca (Django REST + JWT + PostgreSQL + Docker + React JS)

---

## 1. Guion Cronometrado por Integrante (0:00 – 10:00)

### Bloque 1 (`0:00 – 2:00`) — Integrante 1: Caso de negocio, Modelo de datos y Demo CRUD en vivo
- **0:00 – 0:40 (Contexto y modelo en `biblio/models.py`):**
  > *"Nuestro proyecto resuelve la gestión de una biblioteca mediante arquitectura desacoplada. En el backend diseñamos 3 modelos relacionados: `Autor` y `Libro` con relación muchos a muchos (`ManyToManyField` que genera la tabla intermedia `biblio_libro_autores`), y `Libro` con `Prestamo` en relación uno a muchos (`ForeignKey` con `on_delete=models.PROTECT`) para impedir borrar libros que tengan historial de préstamos."*
- **0:40 – 2:00 (Demo en vivo en React + JWT):**
  1. Mostrar la pantalla de Login (`LoginView`) y autenticar con usuario JWT (destacar el badge verde `API OK (postgresql)`).
  2. Abrir la vista **Libros**: mostrar tarjetas con coautores (N:M) y `stock_disponible / stock_total`.
  3. Ir a **Préstamos → + Nuevo Préstamo**, registrar un préstamo (HTTP `201`), mostrar en **Libros** que el stock bajó en 1, y luego hacer clic en **Devolver** (`POST /api/prestamos/<id>/devolver/`) mostrando que el stock se repone automáticamente.

### Bloque 2 (`2:00 – 4:30`) — Integrante 2: Render.com, PostgreSQL, Dockerfile y Variables de entorno
- **2:00 – 3:10 (Infraestructura en Render):**
  1. Mostrar en el navegador `https://biblioteca-api-ti3041.onrender.com/api/health/` devolviendo `{"status": "ok", "database": "connected", "engine": "postgresql"}`.
  2. Mostrar en Render Dashboard los 2 servicios: **Managed PostgreSQL** y **Web Service (Docker)**, y explicar que **no usamos SQLite** en producción.
  3. Mostrar la pestaña **Environment Variables** en Render: `DEBUG=False`, `SECRET_KEY`, `DATABASE_URL` (Internal Database URL), `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` y `LOAD_FIXTURES=true`.
- **3:10 – 4:30 (Código de `Dockerfile`, `entrypoint.sh` y `core/settings.py`):**
  > *"El `Dockerfile` parte de `python:3.12-slim`, instala `requirements.txt` (con `psycopg2-binary`, `gunicorn` y `whitenoise`), normaliza saltos de línea de `entrypoint.sh`, corre `collectstatic` y ejecuta como usuario sin privilegios (`appuser`). Al arrancar, `entrypoint.sh` aplica `migrate --noinput`, carga `datos_iniciales.json` solo si la tabla `Autor` está vacía, y levanta `gunicorn`. Además, en `core/settings.py` lanzamos `ImproperlyConfigured` si `DEBUG=False` y falta `DATABASE_URL` o apunta a `sqlite`."*

### Bloque 3 (`4:30 – 7:00`) — Integrante 3: Uso de IA (`BITACORA_IA.md`), Errores reales y Seguridad JWT
- **4:30 – 5:45 (Bitácora IA y errores reales encontrados):**
  > *"Documentamos cada fase en `BITACORA_IA.md` con el prompt, riesgos de alucinación, flujo de datos y correcciones reales. Por ejemplo, al probar la creación de libros con ISBN con guiones (`978-956-11-1002-1`), detectamos que `MaxLengthValidator(13)` fallaba y que un segundo envío con guiones esquivaba `UniqueValidator` lanzando `IntegrityError` (HTTP `500`). Lo corregimos ampliando `max_length=17` (migración `0002`) y validando unicidad en `LibroSerializer.validate_isbn` tras normalizar los guiones, logrando un HTTP `400` limpio."*
  - Mencionar también el ajuste `npm.ps1` → `npm.cmd` por la política de ejecución de Windows PowerShell.
- **5:45 – 7:00 (JWT + Interceptor Axios + Pruebas automatizadas):**
  1. En **DevTools → Network**, mostrar la cabecera `Authorization: Bearer <token>` enviada automáticamente por el interceptor de `frontend/src/services/api.js`.
  2. Mostrar brevemente `biblio/tests.py` y mencionar los **9 tests automatizados** (CRUD, reglas de stock, `PROTECT`, fixtures y JWT `401`/refresh).

### Bloque 4 (`7:00 – 10:00`) — Equipo completo: Cierre y Rondas de Preguntas
- Resumir en 15 segundos: *"Tenemos una API RESTful contenerizada en Render sobre PostgreSQL, protegida con JWT, consumida desde una SPA React desplegada por HTTPS y respaldada por pruebas y bitácora."*
- Quedar atentos a las preguntas individuales del docente sobre cualquier archivo.

---

## 2. 20 Preguntas Técnicas Probables sobre TU Código (con Respuestas Modelo)

### Modelos y Base de Datos (`biblio/models.py`)

1. **¿Por qué usaron `ManyToManyField` entre `Libro` y `Autor` en lugar de `ForeignKey`?**
   - *Respuesta modelo:* Porque en la vida real un libro (especialmente textos técnicos o antologías) puede tener múltiples coautores, y un autor escribe varios libros. En `biblio/models.py`, `autores = models.ManyToManyField(Autor, related_name='libros')` hace que Django genere automáticamente la tabla intermedia `biblio_libro_autores` y nos permite consultar los libros de un autor con `autor.libros.all()`.

2. **¿Qué hace `on_delete=models.PROTECT` en `Prestamo.libro` y qué pasa si intentan borrar un libro prestado?**
   - *Respuesta modelo:* `PROTECT` impide que la base de datos elimine un `Libro` si existe al menos un `Prestamo` que lo referencia, evitando perder el historial de circulación. Cuando ocurre, Django lanza `ProtectedError`, que capturamos en `LibroViewSet.destroy` y en `custom_exception_handler` (`biblio/exceptions.py`) para responder HTTP `400` en JSON en vez de un error `500`.

3. **¿Por qué `fecha_prestamo` usa `default=timezone.localdate` sin paréntesis en vez de `auto_now_add=True`?**
   - *Respuesta modelo:* Primero, sin paréntesis pasamos la referencia a la función para que se evalúe al crear cada fila (con paréntesis quedaría congelada la fecha de arranque del servidor). Segundo, `default` permite que nuestras fixtures históricas (`datos_iniciales.json`) o ediciones explícitas fijen fechas reales, mientras `auto_now_add=True` bloquearía ese campo como solo lectura.

4. **¿Por qué `biografia` y `observaciones` usan `blank=True, default=''` en lugar de `null=True`?**
   - *Respuesta modelo:* Es la convención oficial de Django para campos `CharField`/`TextField`: evita tener dos representaciones distintas para "sin texto" (`NULL` y cadena vacía `""`). En cambio, `fecha_nacimiento` y `fecha_devolucion_real` sí usan `null=True, blank=True` porque una fecha vacía no puede guardarse como `""`.

### Serializers, Reglas de Negocio y Vistas (`biblio/serializers.py`, `biblio/views.py`)

5. **¿Cómo evitan que dos usuarios presten al mismo tiempo el último ejemplar disponible de un libro?**
   - *Respuesta modelo:* En `PrestamoSerializer.create` (`biblio/serializers.py`) envolvemos la operación en `with transaction.atomic():` y obtenemos el libro con `Libro.objects.select_for_update().get(pk=libro_ref.pk)`. Eso bloquea la fila en PostgreSQL durante la transacción: el segundo usuario espera a que termine el primero, lee `stock_disponible == 0` y recibe un error de validación HTTP `400`.

6. **¿Cómo explican el manejo de `autores` vs `autores_detalle` en `LibroSerializer`?**
   - *Respuesta modelo:* `autores` es un `PrimaryKeyRelatedField(many=True)` que simplifica los `POST`/`PUT` enviando solo una lista de IDs (ej. `[4, 5]`), mientras que `autores_detalle` usa `AutorResumenSerializer(source='autores', many=True, read_only=True)` para que en los `GET` React reciba los nombres completos y nacionalidades sin hacer peticiones extra.

7. **¿Qué hace `LibroSerializer.validate_isbn` y por qué `Libro.isbn` tiene `max_length=17`?**
   - *Respuesta modelo:* Limpia guiones y espacios, valida que quede un ISBN-10 o ISBN-13 válido y verifica unicidad después de normalizar. Subimos `max_length` a `17` (migración `0002`) porque un ISBN-13 con 4 guiones mide 17 caracteres y el `MaxLengthValidator` automático de DRF se ejecuta antes que `validate_isbn`; además, validar unicidad dentro de `validate_isbn` evita que un ISBN repetido con guiones llegue a SQL y lance `IntegrityError` (`500`).

8. **¿Qué pasa si un administrador reduce `stock_total` de un libro en edición?**
   - *Respuesta modelo:* En `LibroSerializer.validate` calculamos `prestados_actuales = self.instance.stock_total - self.instance.stock_disponible`. Si intenta bajar `stock_total` por debajo de los ejemplares actualmente prestados, lanzamos `ValidationError` (HTTP `400`). Si el nuevo total es válido y no envió `stock_disponible`, recalculamos `stock_disponible = stock_total - prestados_actuales`.

9. **¿Cómo optimizan las consultas ORM para evitar el problema N+1?**
   - *Respuesta modelo:* En `AutorViewSet` usamos `Autor.objects.annotate(total_libros=Count('libros'))` para contar libros en el mismo SQL; en `LibroViewSet` usamos `prefetch_related('autores')` para la relación N:M (más `.distinct()` cuando filtramos por `?search=` para evitar duplicados por coautores); y en `PrestamoViewSet` usamos `select_related('libro')` para hacer `JOIN` en la llave foránea `1:N`.

10. **¿Por qué crearon la acción `POST /api/prestamos/<id>/devolver/` si ya existe `PUT`/`PATCH`?**
    - *Respuesta modelo:* Para exponer una operación de negocio atómica e idempotente. En `PrestamoViewSet.devolver` bloqueamos el préstamo y el libro con `select_for_update()`, rechazamos con HTTP `400` si ya estaba `DEVUELTO` (evitando inflar el stock dos veces), fijamos `fecha_devolucion_real = timezone.localdate()` y sumamos `+1` a `stock_disponible` (topado en `stock_total`).

11. **¿Qué sucede cuando eliminan un préstamo activo vs uno ya devuelto?**
    - *Respuesta modelo:* En `PrestamoViewSet.destroy`, dentro de `transaction.atomic()`, revisamos `if prestamo.estado != Prestamo.Estado.DEVUELTO:`. Si el préstamo seguía activo (`PRESTADO` o `ATRASADO`), reponemos `+1` al `stock_disponible` del libro antes de eliminarlo; si ya estaba `DEVUELTO`, el ejemplar ya había regresado al inventario, así que no modificamos el stock.

12. **¿Cómo evitan que un libro quede sin autores al eliminar un autor?**
    - *Respuesta modelo:* En `AutorViewSet.destroy` anotamos la cantidad de autores de cada libro del autor (`autor.libros.annotate(num_autores=Count('autores')).filter(num_autores=1)`). Si existe algún libro donde él sea el único autor, bloqueamos el `DELETE` devolviendo HTTP `400` en JSON con la lista de `libros_afectados`.

### Excepciones, Settings, Docker y Render (`biblio/exceptions.py`, `core/settings.py`, `Dockerfile`, `entrypoint.sh`)

13. **¿Cómo aseguran que los errores `400`, `404` y `500` siempre devuelvan JSON y nunca HTML?**
    - *Respuesta modelo:* En `REST_FRAMEWORK['EXCEPTION_HANDLER']` registramos `biblio.exceptions.custom_exception_handler`, que normaliza los errores de DRF, convierte `ProtectedError` en `400` y captura excepciones no controladas devolviendo `500` en JSON `{error, detalles, status_code}`. Además, en `core/urls.py` asignamos `handler404` y `handler500` a `error_404_json` y `error_500_json` usando `JsonResponse`.

14. **¿Por qué `CorsMiddleware` va antes de `CommonMiddleware` y `WhiteNoiseMiddleware` después de `SecurityMiddleware`?**
    - *Respuesta modelo:* `CorsMiddleware` debe ir al inicio para interceptar peticiones preflight `OPTIONS` desde React antes de que otro middleware redirija o rechace la solicitud. `WhiteNoiseMiddleware` va justo después de `SecurityMiddleware` para servir eficientemente los estáticos recolectados (`staticfiles/`) directo desde Gunicorn sin pasar por el resto de la pila.

15. **¿Cómo garantizan en código que SQLite nunca se use en producción?**
    - *Respuesta modelo:* En `core/settings.py`, `DEBUG` es `False` por defecto. Cuando `not DEBUG and not IS_TESTING`, si `DATABASE_URL` está vacío o si empieza con `'sqlite'`, Django lanza `ImproperlyConfigured` inmediatamente e impide que la aplicación arranque. En desarrollo local (`DEBUG=True`) o tests (`IS_TESTING`) sí permite SQLite para agilidad.

16. **¿Qué hace `entrypoint.sh` y por qué `Dockerfile` ejecuta `sed -i 's/\r$//' /app/entrypoint.sh`?**
    - *Respuesta modelo:* Al desarrollar en Windows, Git o el editor pueden guardar `entrypoint.sh` con finales de línea CRLF (`\r\n`), lo que hace fallar la ejecución en Linux. El `sed` elimina `\r`. Luego `entrypoint.sh` corre `migrate --noinput`, carga `datos_iniciales.json` solo si `LOAD_FIXTURES=true` y `Autor` está vacío, crea el usuario inicial si se definieron variables de superusuario, y ejecuta `exec gunicorn` ligado a `0.0.0.0:${PORT:-8000}` para que Render gestione las señales de proceso.

### Frontend React y JWT (`frontend/`, `djangorestframework-simplejwt`)

17. **¿Por qué usan `VITE_API_URL` en `frontend/src/services/api.js` y qué pasa si olvidan el `/api` final?**
    - *Respuesta modelo:* Vite solo inyecta al código del cliente variables con prefijo `VITE_`. En `api.js` leemos `import.meta.env.VITE_API_URL`, quitamos barras finales redundantes y lo pasamos como `baseURL` de Axios. Como los servicios llaman a `/libros/` o `/auth/login/`, `VITE_API_URL` debe incluir `/api` (ej. `https://biblioteca-api-ti3041.onrender.com/api`).

18. **¿Qué hooks de React utilizaron y para qué sirve cada uno en su SPA?**
    - *Respuesta modelo:* `useState` para manejar datos de formularios, modales, alertas, spinners, filtros y usuario autenticado; `useEffect` para ejecutar llamadas asíncronas iniciales (`/api/health/`, `/api/auth/me/`, carga de tablas y cierre de modales con tecla `Escape`); y `useCallback` para memorizar funciones de carga como `cargarDatos` en las vistas CRUD y evitar re-ejecuciones innecesarias en `useEffect`.

19. **¿Cómo funciona la autenticación JWT desde el Login hasta cada petición CRUD?**
    - *Respuesta modelo:* Al enviar `LoginView`, `authService.login` llama `POST /api/auth/login/` (`TokenObtainPairView`), recibe `access` (vigencia 2 horas) y `refresh` (1 día) y los guarda en `localStorage`, validando luego el perfil en `GET /api/auth/me/`. En cada petición posterior, el interceptor de request en `api.js` inyecta la cabecera `Authorization: Bearer <access>`.

20. **¿Qué ocurre si el token `access` expira mientras el usuario está usando la aplicación?**
    - *Respuesta modelo:* El backend responde HTTP `401`. El interceptor de response en `frontend/src/services/api.js` detecta el `401` (siempre que no venga de `/auth/login/` o `/auth/refresh/` y `_retry` sea falso), llama silenciosamente a `POST /api/auth/refresh/` con el `refresh` token, guarda el nuevo `access` y reintenta la petición original sin interrumpir al usuario. Si el `refresh` también expiró, limpia `localStorage` y dispara el evento `auth:expired` para redirigir a `LoginView`.

---

## 3. Lista de Pruebas en Vivo para Ensayar la Demo

### Pre-chequeo obligatorio (10 minutos antes de defender)
1. Abre `https://biblioteca-api-ti3041.onrender.com/api/health/` en el navegador para despertar la instancia gratuita de Render (evita el *cold start* de ~40s frente al docente).
2. Abre `https://backend-3-611n.onrender.com` (o tu URL de Render Static Site), verifica el badge verde **`API OK (postgresql)`** y abre **DevTools (F12) → pestaña Network** filtrada por `Fetch/XHR`.

### 8 Pruebas cronometradas para el ensayo
1. **Protección JWT sin token (`401`):** En otra pestaña o PowerShell, intenta abrir `https://biblioteca-api-ti3041.onrender.com/api/libros/` sin token -> debe devolver HTTP `401` en JSON.
2. **Registro / Login JWT (`200` + `Bearer`):** En React, inicia sesión (o crea una cuenta en vivo en *Crear cuenta*). Muestra en DevTools el `POST /auth/login/` con `access`/`refresh` y la cabecera `Authorization: Bearer ...` en `GET /api/libros/`.
3. **Relación N:M (`Autor` ↔ `Libro`):** En **Libros → + Nuevo Libro**, crea un libro marcando **2 coautores** e ingresando un ISBN con guiones (ej. `978-956-99-0001-3`). Verifica que aparece la tarjeta con ambos autores y stock `2/2 disp.`.
4. **Validación de negocio (`400` ISBN duplicado):** Intenta crear otro libro con el mismo ISBN -> muestra la alerta roja en pantalla con el HTTP `400` del backend.
5. **Préstamo y descuento automático de stock (`201`):** En **Préstamos → + Nuevo Préstamo**, presta el libro recién creado. Verifica en **Libros** que bajó a `1/2 disp.`.
6. **Bloqueo sin stock (`400`):** Muestra en el selector de **Nuevo Préstamo** que un libro con stock `0` aparece marcado `[AGOTADO]` (y recuerda que el backend también lo bloquea con HTTP `400` si se envía por API).
7. **Devolución y reposición (`200`):** Haz clic en **Devolver** sobre el préstamo creado -> confirma en el modal -> verifica que pasó a `Devuelto` con fecha real de hoy y el libro volvió a `2/2 disp.`.
8. **Integridad referencial `PROTECT` (`400`):** En **Libros**, intenta eliminar el libro que acabas de prestar y devolver -> confirma -> muestra la alerta con HTTP `400` explicando que existen préstamos vinculados a ese libro.
