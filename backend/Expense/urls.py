from django.urls import path

from . import views

urlpatterns = [
    path("masters/", views.masters),
    path("", views.expense_list),
    path("<int:pk>/", views.expense_detail),
    path("<int:pk>/restore/", views.expense_restore),
]
