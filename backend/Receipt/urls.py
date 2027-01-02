from django.urls import path

from . import views
from .advances import apply_advances

urlpatterns = [
    path("masters/", views.masters),
    path("apply-advances/", apply_advances),
    path("", views.receipt_list),
    path("<str:pk>/", views.receipt_detail),
    path("<str:pk>/restore/", views.receipt_restore),
    path("ledger/<str:pk>/", views.ledger_statement),
]