#!/bin/sh
# Script de arranque del contenedor Docker en producción (Render.com).
# "set -e" detiene la ejecución inmediatamente si falla cualquier comando previo.
set -e

echo "[Entrypoint] Aplicando migraciones de base de datos..."
python manage.py migrate --noinput

# Carga inicial idempotente de fixtures: solo si LOAD_FIXTURES=true y no existen autores aún.
if [ "$LOAD_FIXTURES" = "true" ]; then
    echo "[Entrypoint] Verificando carga inicial de datos semilla..."
    python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings'); django.setup(); from django.core.management import call_command; from biblio.models import Autor; print('Datos ya presentes, omitiendo loaddata.') if Autor.objects.exists() else call_command('loaddata', 'datos_iniciales.json')"
fi

# Creación opcional e idempotente de un usuario inicial desde variables de entorno (sin secretos en código).
if [ -n "$DJANGO_SUPERUSER_USERNAME" ] && [ -n "$DJANGO_SUPERUSER_PASSWORD" ]; then
    echo "[Entrypoint] Verificando usuario inicial desde variables de entorno..."
    python -c "import os, django; os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings'); django.setup(); from django.contrib.auth import get_user_model; User = get_user_model(); u = os.environ['DJANGO_SUPERUSER_USERNAME']; e = os.environ.get('DJANGO_SUPERUSER_EMAIL', ''); p = os.environ['DJANGO_SUPERUSER_PASSWORD']; print('Usuario ya existe.') if User.objects.filter(username=u).exists() else User.objects.create_superuser(username=u, email=e, password=p)"
fi

echo "[Entrypoint] Iniciando servidor WSGI Gunicorn en 0.0.0.0:${PORT:-8000}..."
exec gunicorn core.wsgi:application \
    --bind "0.0.0.0:${PORT:-8000}" \
    --workers "${GUNICORN_WORKERS:-2}" \
    --timeout 120 \
    --access-logfile - \
    --error-logfile -
