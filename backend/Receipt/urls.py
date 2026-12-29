from django.urls import path

from . import views

urlpatterns = [
    path("masters/", views.masters),
    path("", views.receipt_list),
    path("<str:pk>/", views.receipt_detail),
    path("<str:pk>/restore/", views.receipt_restore),
    path("ledger/<str:pk>/", views.ledger_statement),
]