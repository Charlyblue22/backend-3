from django.contrib import admin

from .models import Autor, Libro, Prestamo


@admin.register(Autor)
class AutorAdmin(admin.ModelAdmin):
    """Configuración del panel administrativo de Django para el modelo Autor."""

    list_display = ('id', 'apellido', 'nombre', 'nacionalidad', 'fecha_nacimiento')
    search_fields = ('nombre', 'apellido', 'nacionalidad')
    list_filter = ('nacionalidad',)


@admin.register(Libro)
class LibroAdmin(admin.ModelAdmin):
    """Configuración del panel administrativo de Django para el modelo Libro."""

    list_display = ('id', 'titulo', 'isbn', 'genero', 'anio_publicacion', 'stock_disponible', 'stock_total')
    search_fields = ('titulo', 'isbn', 'editorial')
    list_filter = ('genero', 'anio_publicacion')
    filter_horizontal = ('autores',)


@admin.register(Prestamo)
class PrestamoAdmin(admin.ModelAdmin):
    """Configuración del panel administrativo de Django para el modelo Prestamo."""

    list_display = ('id', 'libro', 'nombre_lector', 'estado', 'fecha_prestamo', 'fecha_devolucion_estimada')
    search_fields = ('nombre_lector', 'email_lector', 'libro__titulo')
    list_filter = ('estado', 'fecha_prestamo')
