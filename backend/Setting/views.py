from django.shortcuts import render

# Create your views here.
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from .serializers import PurchaseEntrySettingsSerializer, PurchaseReturnSettingsSerializer, SalesEntrySettingsSerializer,SalesReturnSettingsSerializer,ReceiptVoucherSettingsSerializer, PaymentVoucherSettingsSerializer
from .models import PurchaseEntrySettings, PurchaseReturnSettings,SalesEntrySettings,SalesReturnSettings,ReceiptVoucherSettings, PaymentVoucherSettings

class PurchaseEntrySettingsAPI(APIView):

    def get(self, request):
        settings, created = PurchaseEntrySettings.objects.get_or_create(pk=1)

        serializer = PurchaseEntrySettingsSerializer(settings)

        return Response({"success": True, "settings": serializer.data }, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = PurchaseEntrySettings.objects.get_or_create(pk=1)

        serializer = PurchaseEntrySettingsSerializer(settings, data=request.data, partial=True )

        if serializer.is_valid():
            serializer.save()

            return Response({"success": True, "message": "Purchase Entry settings saved successfully.", "settings": serializer.data }, status=status.HTTP_200_OK)

        return Response({
            "success": False, "errors": serializer.errors }, status=status.HTTP_400_BAD_REQUEST)

class PurchaseReturnSettingsAPI(APIView):

    def get(self, request):
        settings, created = PurchaseReturnSettings.objects.get_or_create(pk=1)

        serializer = PurchaseReturnSettingsSerializer(settings)

        return Response({"success": True, "settings": serializer.data }, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = PurchaseReturnSettings.objects.get_or_create(pk=1)

        serializer = PurchaseReturnSettingsSerializer( settings, data=request.data, partial=True )

        if serializer.is_valid():
            serializer.save()

            return Response({
                "success": True,
                "message": "Purchase Return settings saved successfully.", "settings": serializer.data }, status=status.HTTP_200_OK)

        return Response({ "success": False, "errors": serializer.errors }, status=status.HTTP_400_BAD_REQUEST)

class SalesEntrySettingsAPI(APIView):

    def get(self, request):
        settings, created = SalesEntrySettings.objects.get_or_create(pk=1)

        serializer = SalesEntrySettingsSerializer(settings)

        return Response({"success": True, "settings": serializer.data }, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = SalesEntrySettings.objects.get_or_create(pk=1)

        serializer = SalesEntrySettingsSerializer(settings,data=request.data, partial=True )

        if serializer.is_valid():
            serializer.save()

            return Response({"success": True,"message": "Sales Entry settings saved successfully.", "settings": serializer.data }, status=status.HTTP_200_OK)

        return Response({"success": False,"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

class SalesReturnSettingsAPI(APIView):

    def get(self, request):
        settings, created = SalesReturnSettings.objects.get_or_create(pk=1)

        serializer = SalesReturnSettingsSerializer(settings)

        return Response({"success": True,"settings": serializer.data}, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = SalesReturnSettings.objects.get_or_create(pk=1)

        serializer = SalesReturnSettingsSerializer(settings,data=request.data,partial=True)

        if serializer.is_valid():
            serializer.save()

            return Response({"success": True,"message": "Sales Return settings saved successfully.","settings": serializer.data}, status=status.HTTP_200_OK)

        return Response({"success": False,"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

class ReceiptVoucherSettingsAPI(APIView):

    def get(self, request):
        settings, created = ReceiptVoucherSettings.objects.get_or_create(pk=1)

        serializer = ReceiptVoucherSettingsSerializer(settings)

        return Response({"success": True,"settings": serializer.data}, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = ReceiptVoucherSettings.objects.get_or_create(pk=1)

        serializer = ReceiptVoucherSettingsSerializer(settings,data=request.data,partial=True)

        if serializer.is_valid():
            serializer.save()

            return Response({"success": True,"message": "Receipt Voucher settings saved successfully.","settings": serializer.data}, status=status.HTTP_200_OK)

        return Response({"success": False,"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)

class PaymentVoucherSettingsAPI(APIView):

    def get(self, request):
        settings, created = PaymentVoucherSettings.objects.get_or_create(pk=1)

        serializer = PaymentVoucherSettingsSerializer(settings)

        return Response({"success": True,"settings": serializer.data}, status=status.HTTP_200_OK)

    def put(self, request):
        settings, created = PaymentVoucherSettings.objects.get_or_create(pk=1)

        serializer = PaymentVoucherSettingsSerializer(settings,data=request.data,partial=True)

        if serializer.is_valid():
            serializer.save()

            return Response({"success": True,"message": "Payment Voucher settings saved successfully.","settings": serializer.data}, status=status.HTTP_200_OK)

        return Response({"success": False,"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
