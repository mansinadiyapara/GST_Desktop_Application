
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from .models import KeyboardShortcut
from .serializers import KeyboardShortcutSerializer

from company.scoping import current_company

from .models import (
    PurchaseEntrySettings,
    PurchaseReturnSettings,
    SalesEntrySettings,
    SalesReturnSettings,
    ReceiptVoucherSettings,
    PaymentVoucherSettings,
)

from .serializers import (
    PurchaseEntrySettingsSerializer,
    PurchaseReturnSettingsSerializer,
    SalesEntrySettingsSerializer,
    SalesReturnSettingsSerializer,
    ReceiptVoucherSettingsSerializer,
    PaymentVoucherSettingsSerializer,
)


def company_settings(model):
    """
    Return the opened company's settings,
    creating them if they do not exist.
    """
    if current_company.get() is None:
        raise ValidationError({
            "detail": "Open a company first"
        })

    return model.objects.first() or model.objects.create()


class PurchaseEntrySettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(PurchaseEntrySettings)
        serializer = PurchaseEntrySettingsSerializer(settings)

        return Response(
            {
                "success": True,
                "settings": serializer.data
            },
            status=status.HTTP_200_OK
        )

    def put(self, request):
        settings = company_settings(PurchaseEntrySettings)

        serializer = PurchaseEntrySettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Purchase Entry settings saved successfully.",
                    "settings": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )


class PurchaseReturnSettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(PurchaseReturnSettings)
        serializer = PurchaseReturnSettingsSerializer(settings)

        return Response(
            {
                "success": True,
                "settings": serializer.data
            },
            status=status.HTTP_200_OK
        )

    def put(self, request):
        settings = company_settings(PurchaseReturnSettings)

        serializer = PurchaseReturnSettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Purchase Return settings saved successfully.",
                    "settings": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

class SalesEntrySettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(SalesEntrySettings)

        serializer = SalesEntrySettingsSerializer(settings)

        return Response({
            "success": True,
            "settings": serializer.data
        }, status=status.HTTP_200_OK)

    def put(self, request):
        settings = company_settings(SalesEntrySettings)

        serializer = SalesEntrySettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response({
                "success": True,
                "message": "Sales Entry settings saved successfully.",
                "settings": serializer.data
            }, status=status.HTTP_200_OK)

        return Response({
            "success": False,
            "errors": serializer.errors
        }, status=status.HTTP_400_BAD_REQUEST)


class SalesReturnSettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(SalesReturnSettings)
        serializer = SalesReturnSettingsSerializer(settings)

        return Response(
            {
                "success": True,
                "settings": serializer.data
            },
            status=status.HTTP_200_OK
        )

    def put(self, request):
        settings = company_settings(SalesReturnSettings)

        serializer = SalesReturnSettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Sales Return settings saved successfully.",
                    "settings": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )


class ReceiptVoucherSettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(ReceiptVoucherSettings)
        serializer = ReceiptVoucherSettingsSerializer(settings)

        return Response(
            {
                "success": True,
                "settings": serializer.data
            },
            status=status.HTTP_200_OK
        )

    def put(self, request):
        settings = company_settings(ReceiptVoucherSettings)

        serializer = ReceiptVoucherSettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Receipt Voucher settings saved successfully.",
                    "settings": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )


class PaymentVoucherSettingsAPI(APIView):

    def get(self, request):
        settings = company_settings(PaymentVoucherSettings)
        serializer = PaymentVoucherSettingsSerializer(settings)

        return Response(
            {
                "success": True,
                "settings": serializer.data
            },
            status=status.HTTP_200_OK
        )

    def put(self, request):
        settings = company_settings(PaymentVoucherSettings)

        serializer = PaymentVoucherSettingsSerializer(
            settings,
            data=request.data,
            partial=True
        )

        if serializer.is_valid():
            serializer.save()

            return Response(
                {
                    "success": True,
                    "message": "Payment Voucher settings saved successfully.",
                    "settings": serializer.data
                },
                status=status.HTTP_200_OK
            )

        return Response(
            {
                "success": False,
                "errors": serializer.errors
            },
            status=status.HTTP_400_BAD_REQUEST
        )

DEFAULT_SHORTCUTS = [
    ("KeyH", False, "Dashboard", "Dashboard"),
    ("KeyC", False, "Company Master", "Company Master"),
    ("KeyG", False, "Ledger Groups", "Ledger Groups"),
    ("KeyL", False, "Ledger Master", "Ledger Master"),
    ("KeyI", False, "Item Master", "Item Master"),
    ("KeyI", True, "Item Groups", "Item Groups"),
    ("KeyU", False, "Unit Master", "Unit Master"),
    ("KeyP", False, "Purchase", "Purchase Master"),
    ("KeyP", True, "Purchase Return", "Purchase Return"),
    ("KeyS", False, "Sales", "Sales Master"),
    ("KeyS", True, "Sales Return", "Sales Return"),
    ("KeyR", False, "Receipt", "Receipt"),
    ("KeyY", False, "Payment", "Payment"),
    ("KeyY", True, "Payment Ledger", "Payment Ledger"),
    ("KeyX", False, "Expense", "Expense Master"),
    ("KeyK", False, "Stock Summary", "Stock Summary"),
    ("Comma", False, "Settings", "Settings"),
]

# (action, code, ctrl, alt, label)
DEFAULT_ACTIONS = [
    ("new", "KeyN", False, True, "New / Add on the current screen"),
    ("save", "KeyS", True, False, "Save or Update the open form"),
    ("search", "Slash", False, False, "Go to the search box"),
    ("back", "Escape", False, False, "Back to the list"),
]



class KeyboardShortcutViewSet(viewsets.ModelViewSet):
    queryset = KeyboardShortcut.objects.all()
    serializer_class = KeyboardShortcutSerializer
    pagination_class = None

    def list(self, request, *args, **kwargs):
        # First run: add default screen shortcuts.
        for c, s, l, p in DEFAULT_SHORTCUTS:
            KeyboardShortcut.objects.get_or_create(
                code=c,
                shift=s,
                ctrl=False,
                alt=True,
                defaults={
                    "label": l,
                    "page": p,
                    "action": "",
                },
            )

        # Add built-in action shortcuts if missing.
        for a, c, ct, al, l in DEFAULT_ACTIONS:
            KeyboardShortcut.objects.get_or_create(
                code=c,
                shift=False,
                ctrl=ct,
                alt=al,
                defaults={
                    "label": l,
                    "page": "",
                    "action": a,
                },
            )

        return super().list(request, *args, **kwargs)

    def perform_destroy(self, instance):
        if instance.action:
            raise ValidationError({
                "detail": "This shortcut can be edited, not deleted."
            })

        instance.delete()


