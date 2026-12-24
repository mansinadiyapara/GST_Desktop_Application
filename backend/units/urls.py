from django.urls import path

from . import views

urlpatterns = [
    path("", views.unit_list),
    path("add/", views.unit_add),
    path("update/<int:pk>/", views.unit_update),
    path("trash/<int:pk>/", views.unit_trash),
    path("restore/<int:pk>/", views.unit_restore),
    path("delete/<int:pk>/", views.unit_delete),
]
