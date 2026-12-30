from django.urls import path

from . import views

urlpatterns = [
    path("reports/operations/", views.OperationsView.as_view()),
    path("reports/customers/", views.CustomersView.as_view()),
    path("reports/orders/", views.OrdersReportView.as_view()),
    path("reports/summary/", views.SummaryView.as_view()),
    path("reports/sales/", views.SalesView.as_view()),
    path("reports/products/", views.ProductPerformanceView.as_view()),
    path("reports/low-stock/", views.LowStockView.as_view()),
    path("reports/inventory/", views.InventoryReportView.as_view()),
    path("reports/riders/", views.RiderPerformanceView.as_view()),
    path("reports/failed-deliveries/", views.FailedDeliveryReportView.as_view()),
    path("reports/complaints/", views.ComplaintReportView.as_view()),
    path("reports/reconciliation/", views.ReconciliationView.as_view()),
]
