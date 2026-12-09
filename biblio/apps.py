from django.apps import AppConfig


class BiblioConfig(AppConfig):
    """
    Configuración de la aplicación 'biblio'.
    Define el tipo de llave primaria autoincremental por defecto (BigAutoField)
    y registra el nombre interno de la app dentro del proyecto Django.
    """

    default_auto_field = 'django.db.models.BigAutoField'
    name = 'biblio'
    verbose_name = 'Gestión de Biblioteca'

