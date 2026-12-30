"""Read-only aggregations. Sales = DELIVERED orders; cash figures come from the payment ledger."""
from django.db.models import Count, F, Sum
from django.db.models.functions import TruncDay, TruncMonth, TruncWeek

from apps.accounts.models import Role, User
from apps.complaints.models import Complaint
from apps.deliveries.models import FailedDeliveryReport
from apps.inventory.models import Inventory
from apps.orders.models import Order, OrderItem, OrderStatus
from apps.payments.models import Payment
from apps.riders.models import RiderProfile
from apps.riders.reporting import performance

PERIODS = {"daily": TruncDay, "weekly": TruncWeek, "monthly": TruncMonth}


def _between(qs, field, start, end):
    if start:
        qs = qs.filter(**{f"{field}__date__gte": start})
    if end:
        qs = qs.filter(**{f"{field}__date__lte": end})
    return qs


def _counts(qs, field):
    return {r[field]: r["n"] for r in qs.values(field).order_by().annotate(n=Count("id"))}


def summary(start=None, end=None):
    users = _counts(User.objects.all(), "role")
    orders = _between(Order.objects.all(), "created_at", start, end)
    return {
        "total_users": sum(users.values()),
        "customers": users.get(Role.CUSTOMER, 0), "managers": users.get(Role.MANAGER, 0),
        "riders": users.get(Role.RIDER, 0), "admins": users.get(Role.ADMIN, 0),
        "total_orders": orders.count(), "orders_by_status": _counts(orders, "status"),
        "delivered_sales": orders.filter(status=OrderStatus.DELIVERED).aggregate(s=Sum("total"))["s"] or 0,
    }


def sales(period="daily", start=None, end=None):
    qs = _between(Order.objects.filter(status=OrderStatus.DELIVERED), "created_at", start, end)
    rows = (qs.annotate(period=PERIODS[period]("created_at")).values("period").order_by("period")
            .annotate(orders=Count("id"), items=Sum("subtotal"), delivery_fees=Sum("delivery_fee"),
                      total=Sum("total")))
    return [{**r, "period": r["period"].date()} for r in rows]


def product_performance(start=None, end=None):
    qs = _between(OrderItem.objects.filter(order__status=OrderStatus.DELIVERED), "order__created_at", start, end)
    return list(qs.values("product_id", name=F("product__name")).order_by()
                .annotate(units=Sum("quantity"), revenue=Sum("line_total")).order_by("-units", "product_id"))


def low_stock():
    qs = Inventory.objects.filter(quantity__lte=F("low_stock_threshold"), product__is_archived=False)
    return list(qs.values("product_id", "quantity", "low_stock_threshold", name=F("product__name")))


def inventory_movements(start=None, end=None):
    from apps.inventory.models import StockTransaction

    qs = _between(StockTransaction.objects.all(), "created_at", start, end)
    return list(qs.values("product_id", "transaction_type", name=F("product__name")).order_by()
                .annotate(units=Sum("quantity_change"), movements=Count("id")))


def rider_performance():
    riders = RiderProfile.objects.filter(assignments__isnull=False).distinct().select_related("user")
    return [{"rider_id": r.user_id, "name": r.user.full_name, **performance(r)} for r in riders]


def failed_deliveries(start=None, end=None):
    qs = _between(FailedDeliveryReport.objects.all(), "created_at", start, end)
    return {"total": qs.count(), "by_reason": _counts(qs, "reason"), "by_disposition": _counts(qs, "disposition")}


def complaints(start=None, end=None):
    qs = _between(Complaint.objects.all(), "created_at", start, end)
    return {"total": qs.count(), "by_status": _counts(qs, "status"), "by_category": _counts(qs, "category")}


def reconciliation(start=None, end=None):
    qs = _between(Payment.objects.all(), "created_at", start, end)
    rows = qs.values("status").order_by().annotate(
        count=Count("id"), due=Sum("amount_due"), collected=Sum("amount_collected"), refunded=Sum("amount_refunded"))
    return {
        "by_status": list(rows),
        "awaiting_collection": qs.filter(status="PENDING", order__status=OrderStatus.DELIVERED).count(),
        "awaiting_verification": qs.filter(status="COLLECTED").count(),
        "cash_with_riders": list(qs.filter(status="COLLECTED").values(rider_id=F("collected_by"))
                                 .order_by().annotate(amount=Sum("amount_collected"))),
    }


def operations(user):
    from django.utils import timezone

    from apps.common.permissions import has_staff_permission
    from apps.deliveries.models import ACTIVE_STATUSES, Delivery

    today = timezone.localdate()
    orders = Order.objects.filter(created_at__date=today)
    result = {}
    if has_staff_permission(user, "manage_orders"):
        result["todays_orders"] = orders.count()
        result["pending_orders"] = Order.objects.filter(status=OrderStatus.PENDING).count()
    if has_staff_permission(user, "manage_payments"):
        result["todays_revenue"] = orders.filter(status=OrderStatus.DELIVERED).aggregate(
            total=Sum("total"))["total"] or 0
    if has_staff_permission(user, "manage_inventory"):
        result["low_stock_count"] = len(low_stock())
    if has_staff_permission(user, "manage_complaints"):
        result["open_complaints"] = Complaint.objects.filter(
            status__in=["OPEN", "UNDER_REVIEW", "WAITING_FOR_CUSTOMER"]).count()
    if has_staff_permission(user, "view_tracking"):
        result["active_deliveries"] = Delivery.objects.filter(status__in=ACTIVE_STATUSES).count()
    return result


def customer_activity(start=None, end=None):
    orders = _between(Order.objects.all(), "created_at", start, end)
    return {
        "customers_with_orders": orders.values("customer_id").distinct().count(),
        "repeat_customers": orders.values("customer_id").order_by().annotate(
            orders=Count("id")).filter(orders__gt=1).count(),
        "customers_with_delivered_orders": orders.filter(status=OrderStatus.DELIVERED)
        .values("customer_id").distinct().count(),
    }
