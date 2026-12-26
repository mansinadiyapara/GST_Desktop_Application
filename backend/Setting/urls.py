from django.urls import path
from rest_framework.routers import SimpleRouter
from .views import PurchaseEntrySettingsAPI, PurchaseReturnSettingsAPI, SalesEntrySettingsAPI,SalesReturnSettingsAPI,ReceiptVoucherSettingsAPI,PaymentVoucherSettingsAPI, KeyboardShortcutViewSet

urlpatterns = [
    path("purchase-entry/", PurchaseEntrySettingsAPI.as_view(), name="purchase-entry-settings"),
    path("purchase-return/", PurchaseReturnSettingsAPI.as_view(), name="purchase-return-settings"),
    path("sales-entry/", SalesEntrySettingsAPI.as_view(), name="sales-entry-settings"),
    path("sales-return/", SalesReturnSettingsAPI.as_view(), name="sales-return-settings"),
    path("receipt-voucher/", ReceiptVoucherSettingsAPI.as_view(), name="receipt-voucher-settings"),
    path("payment-voucher/", PaymentVoucherSettingsAPI.as_view(), name="payment-voucher-settings"),

]

router = SimpleRouter()
router.register("shortcuts", KeyboardShortcutViewSet, basename="shortcuts")
urlpatterns += router.urls