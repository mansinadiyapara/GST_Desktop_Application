
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.exceptions import ValidationError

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
