"""Create local, opt-in deliveries through the application services."""
from decimal import ROUND_CEILING, Decimal
from secrets import token_urlsafe

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import Role, User
from apps.accounts.services import create_user_with_profile
from apps.carts.models import MAX_ITEM_QUANTITY
from apps.carts.services import set_item
from apps.common.exceptions import DomainError
from apps.customers.models import Address
from apps.deliveries import services as deliveries
from apps.deliveries.models import Disposition, FailureReason, FoodCondition, ManagerDecision
from apps.orders import services as orders
from apps.orders.models import Order, OrderStatus as S
from apps.payments import services as payments
from apps.products.models import Product
from apps.restaurant.models import Restaurant

RIDER_EMAIL = "rider-demo@happetite.test"
CUSTOMER_EMAIL = "customer-demo@happetite.test"
RIDER_PASSWORD = "RiderDemo!79-Saffron"
SCENARIOS = ("delivered", "returned", "withdrawn", "on-the-way", "pending")
KEY_PREFIX = "happetite-demo-rider-v1-"
KITCHEN_STEPS = (S.CONFIRMED, S.PREPARING, S.READY_FOR_PICKUP)


def create_demo_user(email, role, name, phone, password):
    if User.objects.filter(email=email).exists():
        raise CommandError(f"{email} is already in use. Existing accounts were kept.")
    user = create_user_with_profile(email=email, role=role, full_name=name, phone=phone, password=password)
    user.is_email_verified = user.is_phone_verified = True
    user.save(update_fields=["is_email_verified", "is_phone_verified"])
    return user


def move_to_road(delivery, rider):
    deliveries.accept(delivery.pk, rider)
    deliveries.pick_up(delivery.pk, rider)
    deliveries.start_trip(delivery.pk, rider)


class Command(BaseCommand):
    help = "Create one local demo rider and five realistic deliveries. Requires an active admin."

    def handle(self, *args, **options):
        if settings.SETTINGS_MODULE != "config.settings.dev":
            raise CommandError("Demo rider data is available with config.settings.dev only.")
        try:
            self.seed()
        except DomainError as exc:
            raise CommandError(str(exc.detail)) from exc

    @transaction.atomic
    def seed(self):
        Restaurant.load()
        restaurant = Restaurant.objects.select_for_update().get(pk=1)
        keys = [KEY_PREFIX + name for name in SCENARIOS]
        existing = Order.objects.filter(customer__email=CUSTOMER_EMAIL, idempotency_key__in=keys)
        if existing.count() == len(SCENARIOS):
            self.stdout.write("The five demo deliveries already exist. Their current states were kept.")
            for key, number, status in existing.order_by("id").values_list("idempotency_key", "order_number", "status"):
                self.stdout.write(f"{key.removeprefix(KEY_PREFIX)}: {number} ({status})")
            return
        admin = User.objects.filter(role=Role.ADMIN, is_active=True).order_by("-is_superuser", "id").first()
        if admin is None:
            raise CommandError("Create a website admin with manage.py createsuperuser, then rerun this command.")
        if not restaurant.is_accepting_orders:
            raise CommandError("Turn on Accepting orders in the admin dashboard before seeding demo deliveries.")

        products = Product.objects.filter(
            name="Chicken Biryani", is_available=True, is_active=True, is_archived=False,
            category__is_active=True, category__is_archived=False, inventory__quantity__gte=len(SCENARIOS),
        ).select_related("inventory").order_by("id")
        for product in products:
            qty = max(1, int((restaurant.minimum_order_amount / product.price).to_integral_value(rounding=ROUND_CEILING)))
            if qty <= MAX_ITEM_QUANTITY and product.inventory.quantity >= len(SCENARIOS) * qty:
                break
        else:
            raise CommandError("Add or restock Chicken Biryani in the sample menu so five orders can meet your order minimum.")

        rider = create_demo_user(RIDER_EMAIL, Role.RIDER, "Happetite Demo Rider", "+923004404852", RIDER_PASSWORD)
        customer = create_demo_user(CUSTOMER_EMAIL, Role.CUSTOMER, "Happetite Demo Customer", "+923004404853",
                                    token_urlsafe(24))
        rider.rider_profile.is_approved = rider.rider_profile.is_online = True
        rider.rider_profile.save(update_fields=["is_approved", "is_online"])
        address = Address.objects.create(
            customer=customer, label="Demo address", recipient_name=customer.full_name, phone=customer.phone,
            line1="Demo delivery address", city="Lahore", latitude=Decimal("31.520400"),
            longitude=Decimal("74.358700"), is_default=True,
        )

        # The fixture has two active jobs. Preserve the restaurant's actual operating limit.
        limit = restaurant.max_active_deliveries_per_rider
        if limit < 2:
            Restaurant.objects.filter(pk=restaurant.pk).update(max_active_deliveries_per_rider=2)
        for scenario, key in zip(SCENARIOS, keys):
            set_item(customer, product.pk, qty)
            order, _ = orders.place_order(customer, address_id=address.pk, idempotency_key=key,
                                          note=f"Local rider demo: {scenario}.")
            for status in KITCHEN_STEPS:
                orders.advance(order.pk, status, admin)
            delivery = deliveries.assign_rider(order.pk, rider.pk, admin)
            if scenario == "withdrawn":
                orders.close_without_delivery(order.pk, S.CANCELLED_BY_ADMIN, admin, reason="Demo order withdrawn")
            if scenario in {"delivered", "returned", "on-the-way"}:
                move_to_road(delivery, rider)
            if scenario == "delivered":
                deliveries.arrive(delivery.pk, rider)
                deliveries.complete(delivery.pk, rider, order.delivery_code)
                payments.collect(order.payment.pk, rider, order.total)
                payments.verify(order.payment.pk, admin, order.total)
            if scenario == "returned":
                deliveries.report_failure(delivery.pk, rider, FailureReason.OTHER, "Demo return to restaurant")
                deliveries.decide(delivery.pk, admin, ManagerDecision.RETURN)
                deliveries.rider_returned(delivery.pk, rider)
                deliveries.confirm_return(delivery.pk, admin, FoodCondition.INTACT, Disposition.RESTOCK, "Demo return closed")
            order.refresh_from_db()
            self.stdout.write(f"{scenario}: {order.order_number} ({order.status})")
        if limit < 2:
            Restaurant.objects.filter(pk=restaurant.pk).update(max_active_deliveries_per_rider=limit)
        self.stdout.write(self.style.SUCCESS(f"Demo rider created. Sign in as {RIDER_EMAIL}."))
