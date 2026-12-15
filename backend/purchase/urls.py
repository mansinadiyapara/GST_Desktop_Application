
from rest_framework.routers import DefaultRouter
from django.urls import path
from .views import PurchaseViewSet, purchase_lookups

router = DefaultRouter()

router.register(
    r"purchases",
    PurchaseViewSet,
    basename="purchase"
)

urlpatterns = [
    path("purchase-lookups/", purchase_lookups),
] + router.urls