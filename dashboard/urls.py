from django.urls import path
from . import views

urlpatterns = [
    path('',                                       views.dashboard,        name='dashboard'),
    path('api/lectura/',                            views.recibir_lectura),
    path('api/lecturas/',                           views.api_lecturas),
    path('api/medidores/',                          views.api_medidores),
    path('api/alerta/',                             views.recibir_alerta),
    path('api/alertas/',                            views.api_alertas),
    path('api/alertas/limpiar/',                    views.limpiar_alertas),
    path('api/medidor/<int:medidor_id>/renombrar/', views.renombrar_medidor),
]