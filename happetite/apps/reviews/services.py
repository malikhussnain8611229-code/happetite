from django.db import IntegrityError, transaction

from apps.audit.services import audit
from apps.common.exceptions import Conflict, DomainError
from apps.orders.models import OrderStatus

from .models import Review


@transaction.atomic
def create_review(customer, order_number, product, rating, comment="", request=None):
    order = customer.orders.filter(order_number=order_number).first()
    if order is None:
        raise DomainError("Unknown order.")
    if order.status != OrderStatus.DELIVERED:
        raise Conflict("Only delivered orders can be reviewed.", code="not_eligible")
    if not order.items.filter(product_id=product).exists():
        raise DomainError("That product is not part of the order.", code="not_eligible")
    try:
        review = Review.objects.create(customer=customer, order=order, product_id=product, rating=rating,
                                       comment=comment)
    except IntegrityError:
        raise Conflict("You already reviewed this item.", code="already_reviewed")
    audit(customer, "review.created", review, request)
    return review
