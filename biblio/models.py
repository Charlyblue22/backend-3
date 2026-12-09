from django.db import models
from django.utils import timezone


class Autor(models.Model):
    """
    Modelo que representa a un autor o autora de libros del catálogo.
    Se relaciona de muchos a muchos (N:M) con el modelo Libro.
    """

    nombre = models.CharField(
        max_length=100,
        verbose_name='Nombre',
        help_text='Nombre de pila del autor.',
    )
    apellido = models.CharField(
        max_length=100,
        verbose_name='Apellido',
        help_text='Apellido del autor para ordenar alfabéticamente.',
    )
    nacionalidad = models.CharField(
        max_length=80,
        verbose_name='Nacionalidad',
    )
    fecha_nacimiento = models.DateField(
        null=True,
        blank=True,
        verbose_name='Fecha de nacimiento',
    )
    # Se usa blank=True y default='' en lugar de null=True para seguir la convención
    # oficial de Django en campos de texto y evitar duplicidad entre NULL y "".
    biografia = models.TextField(
        blank=True,
        default='',
        verbose_name='Biografía',
    )
    creado_en = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación',
    )

    class Meta:
        ordering = ['apellido', 'nombre']
        verbose_name = 'Autor'
        verbose_name_plural = 'Autores'

    @property
    def nombre_completo(self) -> str:
        """Retorna el nombre completo formateado para mostrar en serializers y vistas."""
        return f'{self.nombre} {self.apellido}'.strip()

    def __str__(self) -> str:
        """Representación legible del autor en el panel admin y consola de Django."""
        return f'{self.apellido}, {self.nombre}'


class Libro(models.Model):
    """
    Modelo que representa una obra bibliográfica y su inventario físico.
    Mantiene una relación N:M con Autor y una relación 1:N con Prestamo.
    """

    titulo = models.CharField(
        max_length=200,
        verbose_name='Título',
    )
    # Restricción UNIQUE a nivel de base de datos para impedir ISBN duplicados.
    # max_length=17 permite ingresar ISBN-13 con guiones (ej. 978-956-11-1002-1)
    # antes de que LibroSerializer lo normalice a 13 dígitos sin guiones.
    isbn = models.CharField(
        max_length=17,
        unique=True,
        verbose_name='ISBN',
    )
    anio_publicacion = models.PositiveIntegerField(
        verbose_name='Año de publicación',
    )
    editorial = models.CharField(
        max_length=120,
        verbose_name='Editorial',
    )
    genero = models.CharField(
        max_length=60,
        verbose_name='Género',
    )
    stock_total = models.PositiveIntegerField(
        default=1,
        verbose_name='Stock total',
    )
    stock_disponible = models.PositiveIntegerField(
        default=1,
        verbose_name='Stock disponible',
    )
    # Relación muchos a muchos: Django crea automáticamente la tabla intermedia
    # biblio_libro_autores con llaves foráneas hacia Libro y Autor.
    autores = models.ManyToManyField(
        Autor,
        related_name='libros',
        verbose_name='Autores',
    )
    creado_en = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación',
    )

    class Meta:
        ordering = ['titulo']
        verbose_name = 'Libro'
        verbose_name_plural = 'Libros'

    @property
    def disponible(self) -> bool:
        """Indica si existe al menos un ejemplar disponible para préstamo."""
        return self.stock_disponible > 0

    def __str__(self) -> str:
        """Representación legible del libro mostrando título e ISBN."""
        return f'{self.titulo} (ISBN: {self.isbn})'


class Prestamo(models.Model):
    """
    Modelo que registra el préstamo de un ejemplar de Libro a un lector.
    Usa relación 1:N con integridad referencial PROTECT para proteger el historial.
    """

    class Estado(models.TextChoices):
        """Enumeración cerrada de estados válidos para el ciclo de vida del préstamo."""

        PRESTADO = 'PRESTADO', 'Prestado'
        DEVUELTO = 'DEVUELTO', 'Devuelto'
        ATRASADO = 'ATRASADO', 'Atrasado'

    # on_delete=models.PROTECT impide eliminar un Libro que tenga préstamos asociados,
    # preservando la integridad referencial e histórica de la biblioteca.
    libro = models.ForeignKey(
        Libro,
        on_delete=models.PROTECT,
        related_name='prestamos',
        verbose_name='Libro',
    )
    nombre_lector = models.CharField(
        max_length=150,
        verbose_name='Nombre del lector',
    )
    email_lector = models.EmailField(
        verbose_name='Correo del lector',
    )
    # Se pasa la referencia a timezone.localdate (sin paréntesis) para que se evalúe
    # dinámicamente en cada creación y además permita cargar fechas históricas en fixtures.
    fecha_prestamo = models.DateField(
        default=timezone.localdate,
        verbose_name='Fecha de préstamo',
    )
    fecha_devolucion_estimada = models.DateField(
        verbose_name='Fecha de devolución estimada',
    )
    fecha_devolucion_real = models.DateField(
        null=True,
        blank=True,
        verbose_name='Fecha de devolución real',
    )
    estado = models.CharField(
        max_length=15,
        choices=Estado.choices,
        default=Estado.PRESTADO,
        verbose_name='Estado',
    )
    observaciones = models.TextField(
        blank=True,
        default='',
        verbose_name='Observaciones',
    )
    creado_en = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación',
    )

    class Meta:
        ordering = ['-fecha_prestamo', '-id']
        verbose_name = 'Préstamo'
        verbose_name_plural = 'Préstamos'

    def __str__(self) -> str:
        """Representación legible del préstamo con libro, lector y estado actual."""
        return f'{self.libro.titulo} -> {self.nombre_lector} ({self.estado})'
