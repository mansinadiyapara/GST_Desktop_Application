from django.urls import path
from . import views

urlpatterns = [
    path("", views.unit_list, name="unit_list"),
    path("add/", views.unit_add, name="unit_add"),
    path("update/<str:pk>/", views.unit_update, name="unit_update"),
    path("trash/<str:pk>/", views.unit_trash, name="unit_trash"),
    path("restore/<str:pk>/", views.unit_restore, name="unit_restore"),
    path("delete/<str:pk>/", views.unit_delete, name="unit_delete"),
]
