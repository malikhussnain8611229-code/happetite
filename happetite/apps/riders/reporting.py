from django.db.models import Avg, Count, DurationField, ExpressionWrapper, F, Q, Sum

from apps.deliveries.models import AssignmentStatus, DeliveryStatus


def performance(rider):
    deliveries = rider.deliveries.aggregate(
        assigned=Count("id"),
        completed=Count("id", filter=Q(status=DeliveryStatus.DELIVERED)),
        returned=Count("id", filter=Q(status=DeliveryStatus.RETURNED)),
        average=Avg(ExpressionWrapper(F("delivered_at") - F("picked_up_at"), output_field=DurationField()),
                    filter=Q(status=DeliveryStatus.DELIVERED)))
    offers = rider.assignments.aggregate(
        total=Count("id"), rejected=Count("id", filter=Q(status=AssignmentStatus.REJECTED)))
    average = deliveries.pop("average")
    return {
        **deliveries,
        "failed_reports": rider.failure_reports.count(),
        "offers": offers["total"], "offers_rejected": offers["rejected"],
        "average_delivery_minutes": round(average.total_seconds() / 60, 1) if average else None,
        "total_earnings": rider.earnings.aggregate(s=Sum("amount"))["s"] or 0,
    }
