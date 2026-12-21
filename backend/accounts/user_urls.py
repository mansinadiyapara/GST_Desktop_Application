from rest_framework.routers import DefaultRouter
from .users_api import SubAdminViewSet

router = DefaultRouter()
router.register("users", SubAdminViewSet, basename="users")

urlpatterns = router.urls