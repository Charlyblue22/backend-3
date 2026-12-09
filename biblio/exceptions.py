import logging

from django.db.models import ProtectedError
from django.http import JsonResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

# Mapa de mensajes estándar en español según código de estado HTTP.
MENSAJES_ESTADO = {
    status.HTTP_400_BAD_REQUEST: 'Error de validación en los datos enviados.',
    status.HTTP_401_UNAUTHORIZED: 'No autenticado. Debe iniciar sesión.',
    status.HTTP_403_FORBIDDEN: 'No tiene permisos para realizar esta acción.',
    status.HTTP_404_NOT_FOUND: 'El recurso solicitado no existe.',
    status.HTTP_405_METHOD_NOT_ALLOWED: 'Método HTTP no permitido para este endpoint.',
}


def custom_exception_handler(exc, context):
    """
    Manejador global de excepciones para Django REST Framework.
    Garantiza que todos los errores (400, 404, 405, ProtectedError y 500)
    devuelvan una estructura JSON uniforme con las llaves:
    'error', 'detalles' y 'status_code'.
    """
    # Capturamos errores de integridad referencial PROTECT al intentar eliminar
    # un Libro que todavía posee registros en Prestamo.
    if isinstance(exc, ProtectedError):
        return Response(
            {
                'error': 'No se puede eliminar este recurso porque tiene registros asociados.',
                'detalles': 'Existen préstamos vinculados a este libro.',
                'status_code': status.HTTP_400_BAD_REQUEST,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Delegamos primero al manejador nativo de DRF (ValidationError, Http404, etc.).
    response = exception_handler(exc, context)

    if response is not None:
        mensaje_base = MENSAJES_ESTADO.get(
            response.status_code,
            'La solicitud no pudo ser procesada.',
        )
        response.data = {
            'error': mensaje_base,
            'detalles': response.data,
            'status_code': response.status_code,
        }
        return response

    # Si DRF devuelve None, se trata de una excepción no controlada (error 500).
    # Registramos la traza en los logs del servidor y devolvemos JSON limpio sin filtrar detalles internos.
    vista = context.get('view')
    logger.exception('Error interno no controlado en vista %s: %s', vista, exc)
    return Response(
        {
            'error': 'Error interno del servidor.',
            'detalles': 'Ocurrió un error inesperado al procesar la solicitud.',
            'status_code': status.HTTP_500_INTERNAL_SERVER_ERROR,
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def error_404_json(request, exception=None):
    """
    Manejador de rutas inexistentes fuera de DRF (por ejemplo /api/inexistente/).
    Evita que Django devuelva una página HTML 404 y asegura respuesta JSON coherente.
    """
    return JsonResponse(
        {
            'error': 'El recurso solicitado no existe.',
            'detalles': f'La ruta {request.path} no fue encontrada.',
            'status_code': status.HTTP_404_NOT_FOUND,
        },
        status=status.HTTP_404_NOT_FOUND,
    )


def error_500_json(request):
    """
    Manejador global de errores 500 fuera de DRF para responder siempre en JSON.
    """
    return JsonResponse(
        {
            'error': 'Error interno del servidor.',
            'detalles': 'Ocurrió un error inesperado en el servidor.',
            'status_code': status.HTTP_500_INTERNAL_SERVER_ERROR,
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
