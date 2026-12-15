# sale/urls.py   (new file)

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import SaleViewSet, SalesReturnViewSet, sale_lookups

router = DefaultRouter()
router.register("sales", SaleViewSet, basename="sale")
router.register("sales-returns", SalesReturnViewSet, basename="sales-return")

urlpatterns = [
    path("sale-lookups/", sale_lookups),
    path("", include(router.urls)),
]