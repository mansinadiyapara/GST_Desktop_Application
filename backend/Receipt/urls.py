from django.urls import path

from . import views

urlpatterns = [
    path("masters/", views.masters),
    path("", views.receipt_list),
    path("<int:pk>/", views.receipt_detail),
    path("<int:pk>/restore/", views.receipt_restore),
    path("ledger/<int:pk>/", views.ledger_statement),
]
