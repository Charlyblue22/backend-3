from datetime import timedelta

from django.contrib.auth.models import User
from django.core.management import call_command
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Autor, Libro, Prestamo


class BibliotecaAPITests(APITestCase):
    """
    Suite de pruebas de integración para validar los endpoints RESTful,
    autenticación JWT, códigos HTTP (200, 201, 204, 400, 401, 404), reglas de stock y fixtures.
    """

    def setUp(self):
        """Crea usuario autenticado con JWT y datos base mínimos antes de cada prueba."""
        self.user = User.objects.create_user(
            username='bibliotecario',
            email='biblio@inacap.cl',
            password='Password123!',
        )
        res_login = self.client.post(
            '/api/auth/login/',
            {'username': 'bibliotecario', 'password': 'Password123!'},
            format='json',
        )
        self.assertEqual(res_login.status_code, status.HTTP_200_OK)
        self.access_token = res_login.data['access']
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access_token}')

        self.autor1 = Autor.objects.create(
            nombre='Gabriela',
            apellido='Mistral',
            nacionalidad='Chilena',
        )
        self.autor2 = Autor.objects.create(
            nombre='Pablo',
            apellido='Neruda',
            nacionalidad='Chilena',
        )
        self.libro = Libro.objects.create(
            titulo='Desolación',
            isbn='9789561110014',
            anio_publicacion=1922,
            editorial='Universitaria',
            genero='Poesía',
            stock_total=2,
            stock_disponible=2,
        )
        self.libro.autores.add(self.autor1)

    def test_health_check_retorna_200(self):
        """Verifica que /api/health/ responde 200 OK y confirma conexión a BD."""
        response = self.client.get('/api/health/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['status'], 'ok')
        self.assertEqual(response.data['database'], 'connected')

    def test_crud_autor_completo_y_404(self):
        """Prueba POST (201), GET listado/detalle (200), PATCH (200), 404 y DELETE (204)."""
        payload = {
            'nombre': 'Nicanor',
            'apellido': 'Parra',
            'nacionalidad': 'Chilena',
            'fecha_nacimiento': '1914-09-05',
        }
        res_post = self.client.post('/api/autores/', payload, format='json')
        self.assertEqual(res_post.status_code, status.HTTP_201_CREATED)
        autor_id = res_post.data['id']

        res_list = self.client.get('/api/autores/')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_list.data), 3)

        res_patch = self.client.patch(
            f'/api/autores/{autor_id}/',
            {'biografia': 'Creador de la antipoesía.'},
            format='json',
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.assertEqual(res_patch.data['biografia'], 'Creador de la antipoesía.')

        res_delete = self.client.delete(f'/api/autores/{autor_id}/')
        self.assertEqual(res_delete.status_code, status.HTTP_204_NO_CONTENT)

        res_404 = self.client.get(f'/api/autores/{autor_id}/')
        self.assertEqual(res_404.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(res_404.data['status_code'], 404)

    def test_no_permite_eliminar_unico_autor_de_un_libro(self):
        """Impide dejar un libro sin autores al intentar borrar su único autor (400)."""
        res = self.client.delete(f'/api/autores/{self.autor1.id}/')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', res.data)

    def test_crear_libro_nm_y_validaciones_400(self):
        """Prueba relación N:M con varios coautores, ISBN duplicado (400) y stock inválido (400)."""
        payload = {
            'titulo': 'Antología Conjunta',
            'isbn': '978-956-11-1002-1',
            'anio_publicacion': 2020,
            'editorial': 'LOM',
            'genero': 'Poesía',
            'stock_total': 3,
            'autores': [self.autor1.id, self.autor2.id],
        }
        res = self.client.post('/api/libros/', payload, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED, res.data)
        self.assertEqual(res.data['isbn'], '9789561110021')
        self.assertEqual(res.data['stock_disponible'], 3)
        self.assertEqual(len(res.data['autores_detalle']), 2)

        # ISBN duplicado debe devolver HTTP 400
        res_dup = self.client.post('/api/libros/', payload, format='json')
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Stock disponible mayor a stock total debe devolver HTTP 400
        payload_malo = {
            **payload,
            'isbn': '9789561110038',
            'stock_total': 2,
            'stock_disponible': 5,
        }
        res_stock = self.client.post('/api/libros/', payload_malo, format='json')
        self.assertEqual(res_stock.status_code, status.HTTP_400_BAD_REQUEST)

    def test_flujo_prestamo_descuenta_repone_y_protege_libro(self):
        """
        Verifica el ciclo completo de negocio:
        1. Crear préstamo descuenta stock_disponible (201).
        2. Prestar sin stock disponible falla con HTTP 400.
        3. Intentar eliminar un libro con préstamos falla con HTTP 400 (PROTECT).
        4. POST /devolver/ repone stock_disponible (200) y bloquea doble devolución (400).
        5. Eliminar un préstamo activo repone stock_disponible (204).
        """
        hoy = timezone.localdate()
        payload_prestamo = {
            'libro': self.libro.id,
            'nombre_lector': 'Ana Torres',
            'email_lector': 'ana.torres@inacapmail.cl',
            'fecha_prestamo': hoy.isoformat(),
            'fecha_devolucion_estimada': (hoy + timedelta(days=7)).isoformat(),
        }

        # Préstamo 1: stock 2 -> 1
        res1 = self.client.post('/api/prestamos/', payload_prestamo, format='json')
        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        self.libro.refresh_from_db()
        self.assertEqual(self.libro.stock_disponible, 1)

        # Préstamo 2: stock 1 -> 0
        res2 = self.client.post('/api/prestamos/', payload_prestamo, format='json')
        self.assertEqual(res2.status_code, status.HTTP_201_CREATED)
        self.libro.refresh_from_db()
        self.assertEqual(self.libro.stock_disponible, 0)

        # Préstamo 3 sin stock -> 400
        res3 = self.client.post('/api/prestamos/', payload_prestamo, format='json')
        self.assertEqual(res3.status_code, status.HTTP_400_BAD_REQUEST)

        # Intentar borrar libro con préstamos asociados -> 400 (ProtectedError)
        res_del_libro = self.client.delete(f'/api/libros/{self.libro.id}/')
        self.assertEqual(res_del_libro.status_code, status.HTTP_400_BAD_REQUEST)

        # Devolver préstamo 1 -> stock 0 -> 1
        prestamo1_id = res1.data['id']
        res_dev = self.client.post(f'/api/prestamos/{prestamo1_id}/devolver/')
        self.assertEqual(res_dev.status_code, status.HTTP_200_OK)
        self.assertEqual(res_dev.data['estado'], 'DEVUELTO')
        self.libro.refresh_from_db()
        self.assertEqual(self.libro.stock_disponible, 1)

        # Doble devolución -> 400
        res_dev_2 = self.client.post(f'/api/prestamos/{prestamo1_id}/devolver/')
        self.assertEqual(res_dev_2.status_code, status.HTTP_400_BAD_REQUEST)

        # Eliminar préstamo 2 (aún PRESTADO) repone stock 1 -> 2
        prestamo2_id = res2.data['id']
        res_del_p2 = self.client.delete(f'/api/prestamos/{prestamo2_id}/')
        self.assertEqual(res_del_p2.status_code, status.HTTP_204_NO_CONTENT)
        self.libro.refresh_from_db()
        self.assertEqual(self.libro.stock_disponible, 2)

    def test_validacion_fechas_prestamo_400(self):
        """Verifica que fecha_devolucion_estimada anterior a fecha_prestamo retorne 400."""
        hoy = timezone.localdate()
        res = self.client.post(
            '/api/prestamos/',
            {
                'libro': self.libro.id,
                'nombre_lector': 'Luis Gómez',
                'email_lector': 'luis@inacapmail.cl',
                'fecha_prestamo': hoy.isoformat(),
                'fecha_devolucion_estimada': (hoy - timedelta(days=1)).isoformat(),
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_carga_fixtures_consistente(self):
        """Verifica que datos_iniciales.json carga sin errores y mantiene stock consistente."""
        Prestamo.objects.all().delete()
        Libro.objects.all().delete()
        Autor.objects.all().delete()

        call_command('loaddata', 'datos_iniciales.json', verbosity=0)

        self.assertEqual(Autor.objects.count(), 5)
        self.assertEqual(Libro.objects.count(), 6)
        self.assertEqual(Prestamo.objects.count(), 5)

        for libro in Libro.objects.all():
            activos = libro.prestamos.exclude(estado=Prestamo.Estado.DEVUELTO).count()
            self.assertEqual(
                libro.stock_disponible,
                libro.stock_total - activos,
                f'Inconsistencia de stock en fixture para {libro.titulo}',
            )

    def test_endpoints_protegidos_rechazan_sin_token_401(self):
        """Verifica que los endpoints de negocio exigen JWT (401) mientras /api/health/ sigue público (200)."""
        self.client.credentials()

        self.assertEqual(self.client.get('/api/health/').status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get('/api/autores/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/libros/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get('/api/prestamos/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_flujo_jwt_registro_login_me_y_refresh(self):
        """Prueba completa de registro (201), login (200), perfil Bearer (/me) y refresh."""
        self.client.credentials()

        res_reg = self.client.post(
            '/api/auth/register/',
            {
                'username': 'nuevo_lector',
                'email': 'nuevo@inacapmail.cl',
                'first_name': 'Carlos',
                'last_name': 'Díaz',
                'password': 'ClaveSegura123',
            },
            format='json',
        )
        self.assertEqual(res_reg.status_code, status.HTTP_201_CREATED)

        res_login = self.client.post(
            '/api/auth/login/',
            {'username': 'nuevo_lector', 'password': 'ClaveSegura123'},
            format='json',
        )
        self.assertEqual(res_login.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_login.data)
        self.assertIn('refresh', res_login.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res_login.data['access']}")
        res_me = self.client.get('/api/auth/me/')
        self.assertEqual(res_me.status_code, status.HTTP_200_OK)
        self.assertEqual(res_me.data['username'], 'nuevo_lector')

        res_refresh = self.client.post(
            '/api/auth/refresh/',
            {'refresh': res_login.data['refresh']},
            format='json',
        )
        self.assertEqual(res_refresh.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_refresh.data)
