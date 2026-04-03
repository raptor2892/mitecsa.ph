from django.db import models

class Medidor(models.Model):
    nombre = models.CharField(max_length=100, unique=True)
    creado = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.nombre

class Lectura(models.Model):
    medidor           = models.ForeignKey(Medidor, on_delete=models.CASCADE, related_name='lecturas')
    ph                = models.FloatField()
    lluvia_intensidad = models.IntegerField(default=0)
    timestamp         = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.medidor.nombre} — pH {self.ph}"

class Alerta(models.Model):
    TIPOS = [
        ('lluvia_leve',       'Lluvia leve'),
        ('lluvia_fuerte',     'Lluvia fuerte'),
        ('fans_off',          'Ventiladores apagados'),
        ('fans_on',           'Ventiladores encendidos'),
        ('compuerta_cerrada', 'Compuerta cerrada'),
        ('compuerta_abierta', 'Compuerta abierta'),
        ('ph_alto',           'pH alto'),
        ('ph_bajo',           'pH bajo'),
    ]
    medidor   = models.ForeignKey(Medidor, on_delete=models.CASCADE, related_name='alertas')
    tipo      = models.CharField(max_length=30, choices=TIPOS)
    mensaje   = models.CharField(max_length=200)
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"{self.medidor.nombre} — {self.tipo}"