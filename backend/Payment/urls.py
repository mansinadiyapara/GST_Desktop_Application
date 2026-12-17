from django.urls import path
from . import views

urlpatterns = [
    path("masters/", views.masters, name="payment-masters"),
    path("", views.payment_list, name="payment-list"),
    path("<int:pk>/", views.payment_detail, name="payment-detail"),
    path("<int:pk>/restore/", views.payment_restore, name="payment-restore"),
    path("ledger/<int:pk>/", views.ledger_statement, name="ledger_statement"),
]