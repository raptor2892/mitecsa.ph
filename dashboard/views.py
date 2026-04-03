import json
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.shortcuts import render
from django.utils import timezone
from datetime import timedelta
from django.db.models import Avg
from django.db.models.functions import TruncHour, TruncDay, TruncWeek, TruncMonth
from .models import Medidor, Lectura, Alerta

@csrf_exempt
def recibir_lectura(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Solo POST'}, status=405)
    try:
        body              = json.loads(request.body)
        nombre            = body.get('nombre', 'Sin nombre')
        ph                = float(body.get('ph'))
        lluvia_intensidad = int(body.get('lluvia', 0))
        medidor, _        = Medidor.objects.get_or_create(nombre=nombre)
        Lectura.objects.create(medidor=medidor, ph=ph, lluvia_intensidad=lluvia_intensidad)
        if ph < 6.5:
            Alerta.objects.create(medidor=medidor, tipo='ph_bajo',
                mensaje=f'pH bajo detectado: {ph:.2f} — nivel ácido')
        elif ph > 7.5:
            Alerta.objects.create(medidor=medidor, tipo='ph_alto',
                mensaje=f'pH alto detectado: {ph:.2f} — nivel básico')
        return JsonResponse({'ok': True})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)

@csrf_exempt
def recibir_alerta(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Solo POST'}, status=405)
    try:
        body    = json.loads(request.body)
        nombre  = body.get('nombre')
        tipo    = body.get('tipo')
        mensaje = body.get('mensaje', '')
        medidor, _ = Medidor.objects.get_or_create(nombre=nombre)
        Alerta.objects.create(medidor=medidor, tipo=tipo, mensaje=mensaje)
        return JsonResponse({'ok': True})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)

@csrf_exempt
def limpiar_alertas(request):
    if request.method != 'POST':
        return JsonResponse({'error': 'Solo POST'}, status=405)
    try:
        medidor_id = json.loads(request.body).get('medidor')
        Alerta.objects.filter(medidor_id=medidor_id).delete()
        return JsonResponse({'ok': True})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=400)

def api_lecturas(request):
    medidor_id = request.GET.get('medidor')
    rango      = request.GET.get('rango', 'dias')
    if not medidor_id:
        return JsonResponse({'error': 'Falta medidor'}, status=400)
    ahora = timezone.now()
    if rango == 'horas':
        desde = ahora - timedelta(hours=24)
        trunc = TruncHour('timestamp')
        fmt   = '%H:%M'
    elif rango == 'dias':
        desde = ahora - timedelta(days=7)
        trunc = TruncDay('timestamp')
        fmt   = '%d/%m'
    elif rango == 'semanas':
        desde = ahora - timedelta(weeks=8)
        trunc = TruncWeek('timestamp')
        fmt   = 'Sem %W'
    else:
        desde = ahora - timedelta(days=365)
        trunc = TruncMonth('timestamp')
        fmt   = '%b'
    lecturas = (
        Lectura.objects
        .filter(medidor_id=medidor_id, timestamp__gte=desde)
        .annotate(periodo=trunc)
        .values('periodo')
        .annotate(promedio=Avg('ph'))
        .order_by('periodo')
    )
    data = [
        {
            'label':     l['periodo'].strftime(fmt),
            'value':     round(l['promedio'], 2),
            'timestamp': l['periodo'].isoformat()
        }
        for l in lecturas
    ]
    return JsonResponse({'data': data})

def api_medidores(request):
    medidores = list(Medidor.objects.values('id', 'nombre'))
    return JsonResponse({'medidores': medidores})

def api_alertas(request):
    medidor_id = request.GET.get('medidor')
    if not medidor_id:
        return JsonResponse({'error': 'Falta medidor'}, status=400)
    desde   = timezone.now() - timedelta(hours=24)
    alertas = Alerta.objects.filter(
        medidor_id=medidor_id, timestamp__gte=desde
    ).values('tipo', 'mensaje', 'timestamp')
    data = [
        {
            'tipo':      a['tipo'],
            'mensaje':   a['mensaje'],
            'timestamp': a['timestamp'].strftime('%H:%M:%S'),
            'fecha':     a['timestamp'].strftime('%d/%m/%Y'),
        }
        for a in alertas
    ]
    return JsonResponse({'alertas': data})

@csrf_exempt
def renombrar_medidor(request, medidor_id):
    if request.method != 'POST':
        return JsonResponse({'error': 'Solo POST'}, status=405)
    try:
        body         = json.loads(request.body)
        nuevo_nombre = body.get('nombre', '').strip()
        if not nuevo_nombre:
            return JsonResponse({'error': 'Nombre vacío'}, status=400)
        medidor        = Medidor.objects.get(id=medidor_id)
        medidor.nombre = nuevo_nombre
        medidor.save()
        return JsonResponse({'ok': True, 'nombre': medidor.nombre})
    except Medidor.DoesNotExist:
        return JsonResponse({'error': 'No existe'}, status=404)

def dashboard(request):
    return render(request, 'dashboard.html')