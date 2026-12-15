<<<<<<< HEAD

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
=======
# purchase/urls.py   (replace the whole file)

from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .return_views import PurchaseReturnViewSet
from .views import PurchaseViewSet, purchase_lookups

router = DefaultRouter()
router.register("purchases", PurchaseViewSet, basename="purchase")
router.register("purchase-returns", PurchaseReturnViewSet, basename="purchase-return")

urlpatterns = [
    path("purchase-lookups/", purchase_lookups),
    path("", include(router.urls)),
]
>>>>>>> origin/feature-branch
