from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/intake/', include('intake.urls')),
    path('api/portal/', include('portal.urls')),
]
