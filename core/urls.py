"""
URL configuration for core project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('admin/', admin.site.urls),
    # Punto de entrada principal de la API REST desacoplada para React.
    path('api/', include('biblio.urls')),
]

# Manejadores globales para asegurar respuestas JSON en rutas inexistentes (404)
# o fallos internos (500) incluso fuera de los ViewSets de DRF.
handler404 = 'biblio.exceptions.error_404_json'
handler500 = 'biblio.exceptions.error_500_json'

