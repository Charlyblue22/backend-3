from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Autor, Libro, Prestamo


class RegistroUsuarioSerializer(serializers.ModelSerializer):
    """
    Serializer para registrar usuarios nuevos en /api/auth/register/.
    Usa User.objects.create_user() para almacenar siempre contraseñas hasheadas
    (PBKDF2) y nunca en texto plano.
    """

    password = serializers.CharField(
        write_only=True,
        min_length=8,
        help_text='Contraseña de al menos 8 caracteres.',
    )

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'password']
        read_only_fields = ['id']

    def validate_username(self, value: str) -> str:
        """Normaliza y verifica que el nombre de usuario no exista previamente."""
        limpio = value.strip()
        if not limpio:
            raise serializers.ValidationError('El nombre de usuario es obligatorio.')
        if ' ' in limpio:
            raise serializers.ValidationError('El nombre de usuario no debe contener espacios.')
        if User.objects.filter(username__iexact=limpio).exists():
            raise serializers.ValidationError('Este nombre de usuario ya está registrado.')
        return limpio

    def create(self, validated_data):
        """Crea el usuario invocando create_user para aplicar hash seguro a la clave."""
        return User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            password=validated_data['password'],
        )


class AutorResumenSerializer(serializers.ModelSerializer):
    """
    Serializer liviano de Autor utilizado dentro de LibroSerializer
    para exponer los datos legibles de los coautores sin provocar recursión infinita.
    """

    nombre_completo = serializers.ReadOnlyField()

    class Meta:
        model = Autor
        fields = ['id', 'nombre', 'apellido', 'nombre_completo', 'nacionalidad']


class AutorSerializer(serializers.ModelSerializer):
    """
    Serializer completo para el recurso Autor.
    Valida campos obligatorios y calcula la cantidad de libros asociados.
    """

    nombre_completo = serializers.ReadOnlyField()
    total_libros = serializers.SerializerMethodField()

    class Meta:
        model = Autor
        fields = [
            'id',
            'nombre',
            'apellido',
            'nombre_completo',
            'nacionalidad',
            'fecha_nacimiento',
            'biografia',
            'total_libros',
            'creado_en',
        ]
        read_only_fields = ['id', 'creado_en']

    def get_total_libros(self, obj: Autor) -> int:
        """
        Retorna la cantidad de libros asociados al autor.
        Si la vista ya anotó 'total_libros' en el queryset (Count), reutiliza
        ese valor para evitar consultas N+1 a la base de datos.
        """
        anotado = getattr(obj, 'total_libros', None)
        if anotado is not None:
            return int(anotado)
        return obj.libros.count()

    def _validar_texto_obligatorio(self, value: str, campo: str) -> str:
        """Helper interno para limpiar espacios y rechazar cadenas vacías."""
        limpio = value.strip()
        if not limpio:
            raise serializers.ValidationError(
                f'El campo {campo} no puede estar vacío ni contener solo espacios.'
            )
        return limpio

    def validate_nombre(self, value: str) -> str:
        """Valida que el nombre del autor tenga contenido real."""
        return self._validar_texto_obligatorio(value, 'nombre')

    def validate_apellido(self, value: str) -> str:
        """Valida que el apellido del autor tenga contenido real."""
        return self._validar_texto_obligatorio(value, 'apellido')

    def validate_nacionalidad(self, value: str) -> str:
        """Valida que la nacionalidad del autor tenga contenido real."""
        return self._validar_texto_obligatorio(value, 'nacionalidad')

    def validate_fecha_nacimiento(self, value):
        """Impide registrar una fecha de nacimiento en el futuro."""
        if value and value > timezone.localdate():
            raise serializers.ValidationError(
                'La fecha de nacimiento no puede ser posterior a la fecha actual.'
            )
        return value


class LibroSerializer(serializers.ModelSerializer):
    """
    Serializer del recurso Libro.
    - En escritura (POST/PUT/PATCH) recibe una lista de IDs en 'autores'.
    - En lectura (GET) incluye además 'autores_detalle' con los objetos completos.
    - Garantiza la invariante 0 <= stock_disponible <= stock_total.
    """

    autores = serializers.PrimaryKeyRelatedField(
        queryset=Autor.objects.all(),
        many=True,
    )
    autores_detalle = AutorResumenSerializer(
        source='autores',
        many=True,
        read_only=True,
    )
    disponible = serializers.BooleanField(read_only=True)

    class Meta:
        model = Libro
        fields = [
            'id',
            'titulo',
            'isbn',
            'anio_publicacion',
            'editorial',
            'genero',
            'stock_total',
            'stock_disponible',
            'disponible',
            'autores',
            'autores_detalle',
            'creado_en',
        ]
        read_only_fields = ['id', 'creado_en']

    def validate_titulo(self, value: str) -> str:
        """Evita títulos vacíos o compuestos únicamente por espacios."""
        limpio = value.strip()
        if not limpio:
            raise serializers.ValidationError('El título del libro es obligatorio.')
        return limpio

    def validate_isbn(self, value: str) -> str:
        """
        Normaliza el ISBN quitando guiones y espacios, verifica que tenga
        exactamente 10 caracteres (9 dígitos + dígito/X) o 13 dígitos numéricos,
        y comprueba unicidad ya normalizado para devolver HTTP 400 (no 500)
        cuando el cliente envía un ISBN repetido con guiones.
        """
        limpio = value.replace('-', '').replace(' ', '').upper()
        es_isbn13 = len(limpio) == 13 and limpio.isdigit()
        es_isbn10 = len(limpio) == 10 and limpio[:9].isdigit() and (limpio[9].isdigit() or limpio[9] == 'X')
        if not (es_isbn13 or es_isbn10):
            raise serializers.ValidationError(
                'El ISBN debe tener formato válido de 10 o 13 caracteres (sin contar guiones).'
            )
        queryset = Libro.objects.filter(isbn=limpio)
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError(
                'Ya existe un libro registrado con este ISBN.'
            )
        return limpio

    def validate_anio_publicacion(self, value: int) -> int:
        """Valida que el año esté entre la invención de la imprenta (1450) y el año actual."""
        anio_actual = timezone.localdate().year
        if value < 1450 or value > anio_actual:
            raise serializers.ValidationError(
                f'El año de publicación debe estar entre 1450 y {anio_actual}.'
            )
        return value

    def validate_stock_total(self, value: int) -> int:
        """Exige al menos 1 ejemplar físico al registrar o editar un libro."""
        if value < 1:
            raise serializers.ValidationError('El stock total debe ser al menos 1 ejemplar.')
        return value

    def validate_autores(self, value):
        """Exige que todo libro tenga al menos un autor asociado (integridad N:M)."""
        if not value:
            raise serializers.ValidationError('Debe asociar al menos un autor al libro.')
        return value

    def validate(self, attrs):
        """
        Validación cruzada de inventario entre stock_total y stock_disponible:
        - En creación: si no se envía stock_disponible, se iguala a stock_total.
        - En edición: impide reducir stock_total por debajo de los ejemplares ya prestados
          y recalcula stock_disponible automáticamente si solo se modificó stock_total.
        """
        if self.instance is None:
            stock_total = attrs.get('stock_total', 1)
            stock_disponible = attrs.get('stock_disponible', stock_total)
            attrs['stock_disponible'] = stock_disponible
        else:
            stock_total = attrs.get('stock_total', self.instance.stock_total)
            prestados_actuales = self.instance.stock_total - self.instance.stock_disponible

            if stock_total < prestados_actuales:
                raise serializers.ValidationError({
                    'stock_total': (
                        f'No puede fijar el stock total en {stock_total} porque existen '
                        f'{prestados_actuales} ejemplar(es) actualmente prestado(s).'
                    )
                })

            if 'stock_disponible' in attrs:
                stock_disponible = attrs['stock_disponible']
            elif 'stock_total' in attrs:
                # Si el usuario aumentó o ajustó stock_total sin enviar stock_disponible,
                # mantenemos coherente la cantidad de ejemplares actualmente prestados.
                stock_disponible = stock_total - prestados_actuales
                attrs['stock_disponible'] = stock_disponible
            else:
                stock_disponible = self.instance.stock_disponible

        if stock_disponible < 0 or stock_disponible > stock_total:
            raise serializers.ValidationError({
                'stock_disponible': (
                    'El stock disponible debe estar entre 0 y el stock total del libro.'
                )
            })

        return attrs


class PrestamoSerializer(serializers.ModelSerializer):
    """
    Serializer del recurso Préstamo con lógica transaccional de inventario.
    Al crear un préstamo descuenta 1 ejemplar del libro; al marcarlo como DEVUELTO
    repone 1 ejemplar de manera atómica usando select_for_update().
    """

    libro = serializers.PrimaryKeyRelatedField(queryset=Libro.objects.all())
    libro_titulo = serializers.CharField(source='libro.titulo', read_only=True)
    libro_isbn = serializers.CharField(source='libro.isbn', read_only=True)
    estado_display = serializers.CharField(source='get_estado_display', read_only=True)

    class Meta:
        model = Prestamo
        fields = [
            'id',
            'libro',
            'libro_titulo',
            'libro_isbn',
            'nombre_lector',
            'email_lector',
            'fecha_prestamo',
            'fecha_devolucion_estimada',
            'fecha_devolucion_real',
            'estado',
            'estado_display',
            'observaciones',
            'creado_en',
        ]
        read_only_fields = ['id', 'creado_en']

    def validate_nombre_lector(self, value: str) -> str:
        """Valida que el nombre del lector no esté vacío."""
        limpio = value.strip()
        if not limpio:
            raise serializers.ValidationError('El nombre del lector es obligatorio.')
        return limpio

    def validate(self, attrs):
        """
        Reglas cruzadas del préstamo:
        1. La fecha estimada de devolución no puede ser anterior a la fecha de préstamo.
        2. Al editar, no se permite reasignar el préstamo a otro libro diferente.
        3. No se permite crear un préstamo nuevo directamente en estado DEVUELTO.
        """
        fecha_prestamo = attrs.get(
            'fecha_prestamo',
            self.instance.fecha_prestamo if self.instance else timezone.localdate(),
        )
        fecha_estimada = attrs.get(
            'fecha_devolucion_estimada',
            self.instance.fecha_devolucion_estimada if self.instance else None,
        )

        if fecha_estimada and fecha_prestamo and fecha_estimada < fecha_prestamo:
            raise serializers.ValidationError({
                'fecha_devolucion_estimada': (
                    'La fecha de devolución estimada no puede ser anterior a la fecha de préstamo.'
                )
            })

        if self.instance is None:
            estado_inicial = attrs.get('estado', Prestamo.Estado.PRESTADO)
            if estado_inicial == Prestamo.Estado.DEVUELTO:
                raise serializers.ValidationError({
                    'estado': 'Un préstamo nuevo debe crearse en estado PRESTADO o ATRASADO.'
                })
        else:
            if 'libro' in attrs and attrs['libro'].pk != self.instance.libro_id:
                raise serializers.ValidationError({
                    'libro': 'No se puede cambiar el libro de un préstamo ya registrado.'
                })

        return attrs

    def create(self, validated_data):
        """
        Crea un préstamo dentro de una transacción atómica:
        bloquea la fila del Libro en la BD (select_for_update) para evitar condiciones
        de carrera si dos usuarios solicitan el último ejemplar simultáneamente.
        """
        libro_ref = validated_data['libro']

        with transaction.atomic():
            libro = Libro.objects.select_for_update().get(pk=libro_ref.pk)
            if libro.stock_disponible <= 0:
                raise serializers.ValidationError({
                    'libro': 'No hay ejemplares disponibles de este libro para prestar.'
                })

            libro.stock_disponible -= 1
            libro.save(update_fields=['stock_disponible'])

            validated_data['libro'] = libro
            return super().create(validated_data)

    def update(self, instance, validated_data):
        """
        Actualiza un préstamo sincronizando el inventario cuando cambia el estado
        entre activo (PRESTADO/ATRASADO) y DEVUELTO dentro de transaction.atomic().
        """
        estado_anterior = instance.estado
        nuevo_estado = validated_data.get('estado', estado_anterior)

        with transaction.atomic():
            libro = Libro.objects.select_for_update().get(pk=instance.libro_id)

            era_activo = estado_anterior != Prestamo.Estado.DEVUELTO
            sera_devuelto = nuevo_estado == Prestamo.Estado.DEVUELTO

            if era_activo and sera_devuelto:
                if libro.stock_disponible < libro.stock_total:
                    libro.stock_disponible += 1
                    libro.save(update_fields=['stock_disponible'])
                if not validated_data.get('fecha_devolucion_real'):
                    validated_data['fecha_devolucion_real'] = timezone.localdate()

            elif not era_activo and not sera_devuelto:
                # Si se reactiva un préstamo devuelto, volvemos a validar stock disponible.
                if libro.stock_disponible <= 0:
                    raise serializers.ValidationError({
                        'estado': (
                            'No hay ejemplares disponibles para reactivar este préstamo.'
                        )
                    })
                libro.stock_disponible -= 1
                libro.save(update_fields=['stock_disponible'])
                validated_data['fecha_devolucion_real'] = None

            return super().update(instance, validated_data)
