from django.urls import path

from .views import (
    LoginView,
    LogoutView,
    MeView,
    ProjectDetailView,
    ProjectListView,
)

urlpatterns = [
    path('login/', LoginView.as_view(), name='portal-login'),
    path('logout/', LogoutView.as_view(), name='portal-logout'),
    path('me/', MeView.as_view(), name='portal-me'),
    path('projects/', ProjectListView.as_view(), name='portal-projects'),
    path('projects/<int:pk>/', ProjectDetailView.as_view(), name='portal-project-detail'),
]
