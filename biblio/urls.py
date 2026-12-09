from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import (
    AutorViewSet,
    LibroViewSet,
    PrestamoViewSet,
    health_check,
    perfil_usuario,
    registrar_usuario,
)

# DefaultRouter genera automáticamente las rutas RESTful estándar para cada ViewSet:
# - GET/POST       /api/<recurso>/
# - GET/PUT/PATCH/DELETE /api/<recurso>/<id>/
# además de acciones personalizadas como POST /api/prestamos/<id>/devolver/.
router = DefaultRouter()
router.register(r'autores', AutorViewSet, basename='autor')
router.register(r'libros', LibroViewSet, basename='libro')
router.register(r'prestamos', PrestamoViewSet, basename='prestamo')

urlpatterns = [
    path('health/', health_check, name='health-check'),
    # Endpoints de autenticación JWT (SimpleJWT + registro y perfil)
    path('auth/login/', TokenObtainPairView.as_view(), name='token-obtain-pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/register/', registrar_usuario, name='auth-register'),
    path('auth/me/', perfil_usuario, name='auth-me'),
    path('', include(router.urls)),
]
