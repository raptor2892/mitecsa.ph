import requests
import time
import random

URL = "http://127.0.0.1:8000"

sensores = [
    {"nombre": "pH metro 3 caminos", "ph_base": 6.8, "tendencia": 0.0, "lluvia": 0},
    {"nombre": "pH metro río norte",  "ph_base": 7.2, "tendencia": 0.0, "lluvia": 0},
]

UMBRAL_LLUVIA_LEVE   = 400
UMBRAL_LLUVIA_FUERTE = 800
ADC_MAX              = 4095

def post(ruta, body):
    try:
        res = requests.post(f"{URL}{ruta}", json=body, timeout=5)
        return res.json()
    except Exception as e:
        print(f"  Error: {e}")
        return {}

def enviar_alerta(nombre, tipo, mensaje):
    res = post("/api/alerta/", {"nombre": nombre, "tipo": tipo, "mensaje": mensaje})
    print(f"  ALERTA [{tipo}] → {mensaje}")
    return res

def simular_lluvia(sensor):
    """Lluvia que sube y baja gradualmente"""
    cambio = random.uniform(-300, 400)
    sensor["lluvia"] = max(0, min(ADC_MAX, sensor["lluvia"] + cambio))
    return int(sensor["lluvia"])

print("=" * 60)
print("  Mitesca — Simulador ESP32")
print("=" * 60)
print()

# Estado anterior para detectar cambios
estado_anterior = {s["nombre"]: {"fans": True, "compuerta": True} for s in sensores}

while True:
    for sensor in sensores:
        nombre = sensor["nombre"]
        estado = estado_anterior[nombre]

        print(f"── {nombre} ──────────────────────────")

        # ── pH con tendencia ──────────────────────────────────────
        sensor["tendencia"] += random.uniform(-0.15, 0.15)
        sensor["tendencia"]  = max(-2.0, min(2.0, sensor["tendencia"]))
        ph = round(sensor["ph_base"] + sensor["tendencia"] + random.uniform(-0.05, 0.05), 2)
        ph = max(4.0, min(10.0, ph))

        # Enviar lectura
        res = post("/api/lectura/", {"nombre": nombre, "ph": ph})

        # Barra visual de pH
        barra  = "█" * int((ph - 4) * 8)
        color  = "ACIDO" if ph < 6.5 else "NEUTRO" if ph <= 7.5 else "BASICO"
        print(f"  pH={ph:.2f} [{barra:<48}] {color}")

        # ── Lluvia ───────────────────────────────────────────────
        intensidad = simular_lluvia(sensor)
        lluvia_barra = "█" * int(intensidad / 100)
        print(f"  Lluvia ADC={intensidad:4d} [{lluvia_barra:<41}]")

        if intensidad < UMBRAL_LLUVIA_LEVE:
            nivel = "DESPEJADO"
            if not estado["fans"]:
                estado["fans"] = True
                enviar_alerta(nombre, "fans_on", "Ventiladores encendidos — clima despejado")
            if not estado["compuerta"]:
                estado["compuerta"] = True
                enviar_alerta(nombre, "compuerta_abierta", "Compuerta abierta — lluvia cesó")

        elif intensidad < UMBRAL_LLUVIA_FUERTE:
            nivel = "LLUVIA LEVE"
            if estado["fans"]:
                estado["fans"] = False
                enviar_alerta(nombre, "fans_off",    "Ventiladores apagados — lluvia ligera")
                enviar_alerta(nombre, "lluvia_leve", "Lluvia ligera detectada")

        else:
            nivel = "LLUVIA FUERTE"
            if estado["fans"]:
                estado["fans"] = False
                enviar_alerta(nombre, "fans_off",    "Ventiladores apagados — lluvia fuerte")
                enviar_alerta(nombre, "lluvia_fuerte", "Lluvia fuerte detectada")
            if estado["compuerta"]:
                estado["compuerta"] = False
                enviar_alerta(nombre, "compuerta_cerrada", "Compuerta cerrada — lluvia intensa")

        fans_txt      = "ON  💨" if estado["fans"]      else "OFF ❄"
        compuerta_txt = "ABIERTA 🔓" if estado["compuerta"] else "CERRADA 🔒"
        print(f"  Estado: {nivel} | Fans: {fans_txt} | Compuerta: {compuerta_txt}")
        print()

    print(f"  Esperando 5 segundos...")
    print()
    time.sleep(5)