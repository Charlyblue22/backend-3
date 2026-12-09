# Imagen base oficial liviana de Python 3.12 (estable y con wheels binarios para psycopg2-binary)
FROM python:3.12-slim

# Evita archivos .pyc innecesarios y fuerza que los logs salgan directo a la consola de Render
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Se copian e instalan primero las dependencias para aprovechar la caché de capas de Docker
COPY requirements.txt /app/
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copia el resto del código fuente del proyecto Django
COPY . /app/

# Normaliza posibles saltos de línea CRLF de Windows en entrypoint.sh y da permiso de ejecución
RUN sed -i 's/\r$//' /app/entrypoint.sh && chmod +x /app/entrypoint.sh

# Recolecta archivos estáticos (CSS/JS de Admin y DRF) con valores temporales de compilación
RUN DEBUG=True SECRET_KEY=build-only-key python manage.py collectstatic --noinput

# Crea un usuario sin privilegios de root por seguridad en producción
RUN useradd --create-home --shell /bin/bash appuser && \
    chown -R appuser:appuser /app
USER appuser

# Puerto documentado (Render inyecta dinámicamente la variable PORT en tiempo de ejecución)
EXPOSE 8000

# Ejecuta migraciones, fixtures opcionales y levanta Gunicorn
ENTRYPOINT ["/app/entrypoint.sh"]
