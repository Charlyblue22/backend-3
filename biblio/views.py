from django.db import connection, transaction
from django.db.models import Count, ProtectedError, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Autor, Libro, Prestamo
from .serializers import (
    AutorSerializer,
    LibroSerializer,
    PrestamoSerializer,
    RegistroUsuarioSerializer,
)


class AutorViewSet(viewsets.ModelViewSet):
    """
    ViewSet RESTful para gestionar Autores (/api/autores/ y /api/autores/<id>/).
    Provee automáticamente GET (list/retrieve), POST, PUT, PATCH y DELETE.
    """

    serializer_class = AutorSerializer

    def get_queryset(self):
        """
        Consulta optimizada con anotación Count('libros') para calcular total_libros
        en una sola consulta SQL y soporte de búsqueda textual con ?search=.
        """
        queryset = Autor.objects.annotate(
            total_libros=Count('libros')
        ).order_by('apellido', 'nombre')

        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(nombre__icontains=search)
                | Q(apellido__icontains=search)
                | Q(nacionalidad__icontains=search)
            )
        return queryset

    def destroy(self, request, *args, **kwargs):
        """
        Sobrescribe DELETE para impedir borrar un autor si es el único autor
        registrado de algún libro (evitando libros huérfanos sin autor).
        """
        autor = self.get_object()
        libros_huerfanos = [
            libro.titulo
            for libro in autor.libros.annotate(num_autores=Count('autores')).filter(num_autores=1)
        ]
        if libros_huerfanos:
            return Response(
                {
                    'error': 'No se puede eliminar este autor porque es el único autor de uno o más libros.',
                    'detalles': {'libros_afectados': libros_huerfanos},
                    'status_code': status.HTTP_400_BAD_REQUEST,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        self.perform_destroy(autor)
        return Response(status=status.HTTP_204_NO_CONTENT)


class LibroViewSet(viewsets.ModelViewSet):
    """
    ViewSet RESTful para gestionar Libros (/api/libros/ y /api/libros/<id>/).
    Optimiza la carga de relaciones N:M mediante prefetch_related('autores').
    """

    serializer_class = LibroSerializer

    def get_queryset(self):
        """
        Retorna el catálogo de libros precargando sus autores en una consulta extra
        eficiente (evita el problema N+1). Soporta filtros ?search=, ?genero= y ?disponible=.
        """
        queryset = Libro.objects.prefetch_related('autores').order_by('titulo')

        search = self.request.query_params.get('search', '').strip()
        if search:
            # .distinct() evita filas duplicadas cuando un libro tiene varios coautores
            # que coinciden con el término buscado.
            queryset = queryset.filter(
                Q(titulo__icontains=search)
                | Q(isbn__icontains=search)
                | Q(editorial__icontains=search)
                | Q(autores__nombre__icontains=search)
                | Q(autores__apellido__icontains=search)
            ).distinct()

        genero = self.request.query_params.get('genero', '').strip()
        if genero:
            queryset = queryset.filter(genero__iexact=genero)

        disponible = self.request.query_params.get('disponible', '').strip().lower()
        if disponible == 'true':
            queryset = queryset.filter(stock_disponible__gt=0)
        elif disponible == 'false':
            queryset = queryset.filter(stock_disponible=0)

        return queryset

    def destroy(self, request, *args, **kwargs):
        """
        Elimina un libro solo si no posee préstamos asociados.
        Captura ProtectedError de Django y devuelve HTTP 400 en JSON coherente.
        """
        libro = self.get_object()
        try:
            self.perform_destroy(libro)
        except ProtectedError:
            return Response(
                {
                    'error': 'No se puede eliminar este libro porque tiene préstamos registrados.',
                    'detalles': 'Elimine o archive primero el historial incompatible, o conserve el registro para auditoría.',
                    'status_code': status.HTTP_400_BAD_REQUEST,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class PrestamoViewSet(viewsets.ModelViewSet):
    """
    ViewSet RESTful para gestionar Préstamos (/api/prestamos/ y /api/prestamos/<id>/).
    Incluye la acción personalizada POST /api/prestamos/<id>/devolver/ para registrar
    la devolución y reponer automáticamente el stock disponible.
    """

    serializer_class = PrestamoSerializer

    def get_queryset(self):
        """
        Usa select_related('libro') para traer los datos del libro en un único JOIN SQL.
        Soporta filtros por ?estado=, ?libro= y ?search=.
        """
        queryset = Prestamo.objects.select_related('libro').order_by('-fecha_prestamo', '-id')

        estado = self.request.query_params.get('estado', '').strip().upper()
        if estado:
            queryset = queryset.filter(estado=estado)

        libro_id = self.request.query_params.get('libro', '').strip()
        if libro_id.isdigit():
            queryset = queryset.filter(libro_id=int(libro_id))

        search = self.request.query_params.get('search', '').strip()
        if search:
            queryset = queryset.filter(
                Q(nombre_lector__icontains=search)
                | Q(email_lector__icontains=search)
                | Q(libro__titulo__icontains=search)
                | Q(libro__isbn__icontains=search)
            )

        return queryset

    @action(detail=True, methods=['post'], url_path='devolver')
    def devolver(self, request, pk=None):
        """
        Acción de negocio: POST /api/prestamos/<id>/devolver/
        Marca un préstamo activo como DEVUELTO, asigna fecha_devolucion_real
        y repone +1 ejemplar al stock_disponible del libro de forma atómica.
        """
        with transaction.atomic():
            prestamo = Prestamo.objects.select_for_update().select_related('libro').filter(pk=pk).first()
            if prestamo is None:
                return Response(
                    {
                        'error': 'El recurso solicitado no existe.',
                        'detalles': f'No existe un préstamo con id={pk}.',
                        'status_code': status.HTTP_404_NOT_FOUND,
                    },
                    status=status.HTTP_404_NOT_FOUND,
                )

            if prestamo.estado == Prestamo.Estado.DEVUELTO:
                return Response(
                    {
                        'error': 'Este préstamo ya fue devuelto anteriormente.',
                        'detalles': f'Fecha de devolución registrada: {prestamo.fecha_devolucion_real}.',
                        'status_code': status.HTTP_400_BAD_REQUEST,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            libro = Libro.objects.select_for_update().get(pk=prestamo.libro_id)
            if libro.stock_disponible < libro.stock_total:
                libro.stock_disponible += 1
                libro.save(update_fields=['stock_disponible'])

            prestamo.estado = Prestamo.Estado.DEVUELTO
            prestamo.fecha_devolucion_real = timezone.localdate()
            prestamo.save(update_fields=['estado', 'fecha_devolucion_real'])

        serializer = self.get_serializer(prestamo)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def destroy(self, request, *args, **kwargs):
        """
        Al eliminar un préstamo que aún estaba activo (PRESTADO o ATRASADO),
        repone el ejemplar al stock_disponible del libro antes de borrar el registro.
        """
        with transaction.atomic():
            prestamo = self.get_object()
            if prestamo.estado != Prestamo.Estado.DEVUELTO:
                libro = Libro.objects.select_for_update().get(pk=prestamo.libro_id)
                if libro.stock_disponible < libro.stock_total:
                    libro.stock_disponible += 1
                    libro.save(update_fields=['stock_disponible'])

            self.perform_destroy(prestamo)

        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([AllowAny])
def registrar_usuario(request):
    """
    Endpoint público (/api/auth/register/) para crear cuentas nuevas de biblioteca.
    Devuelve HTTP 201 con los datos públicos del usuario (sin contraseña).
    """
    serializer = RegistroUsuarioSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    return Response(
        {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'mensaje': 'Usuario registrado correctamente. Ahora puedes iniciar sesión.',
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def perfil_usuario(request):
    """
    Endpoint protegido (/api/auth/me/) que valida el Bearer Token JWT
    y devuelve la identidad del usuario autenticado.
    """
    user = request.user
    return Response(
        {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
            'is_staff': user.is_staff,
        },
        status=status.HTTP_200_OK,
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """
    Endpoint de diagnóstico (/api/health/) usado para verificar que la API está
    en línea y que la conexión a la base de datos activa responde correctamente.
    """
    try:
        connection.ensure_connection()
        return Response(
            {
                'status': 'ok',
                'database': 'connected',
                'engine': connection.settings_dict.get('ENGINE', '').split('.')[-1],
            },
            status=status.HTTP_200_OK,
        )
    except Exception as exc:
        return Response(
            {
                'status': 'error',
                'database': 'disconnected',
                'detalles': str(exc),
                'status_code': status.HTTP_500_INTERNAL_SERVER_ERROR,
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
