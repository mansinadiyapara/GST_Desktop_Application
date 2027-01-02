from django.urls import path

from . import views
from .limits import card_limits
from .advances import apply_advances

urlpatterns = [
    path("masters/", views.masters, name="payment-masters"),
    path("card-limits/", card_limits, name="payment-card-limits"),
    path("apply-advances/", apply_advances),
    path("", views.payment_list, name="payment-list"),
    path("<str:pk>/", views.payment_detail, name="payment-detail"),
    path("<str:pk>/restore/", views.payment_restore, name="payment-restore"),
    path("ledger/<str:pk>/", views.ledger_statement, name="ledger_statement"),
]