from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils.text import slugify

from apps.accounts.models import Role, User
from apps.announcements.models import Announcement, Audience
from apps.announcements.services import dispatch_if_due
from apps.inventory.models import Inventory
from apps.products.models import Category, Product, ProductImage
from apps.restaurant.models import Restaurant


PHOTOS = Path(__file__).with_name("sample_photos")

MENU = {
    "Sample Mains": [
        ("Chicken Biryani", "Layered basmati rice and spiced chicken, finished with crisp onions and served with cooling raita.", "650.00", 22),
        ("Chickpea Rice Bowl", "Tender chickpeas over basmati rice with cucumber, lemon and fresh coriander.", "480.00", 16),
        ("Grilled Chicken Wrap", "Flame-grilled chicken, crunchy vegetables and yogurt sauce in a warm wrap.", "520.00", 15),
    ],
    "Rice & Curries": [
        ("Beef Biryani", "Slow-cooked beef layered with fragrant basmati and warm biryani spices.", "820.00", 25),
        ("Chicken Pulao", "Basmati simmered in seasoned chicken stock with whole spices and fried onions.", "590.00", 21),
        ("Chicken Karahi", "Chicken in a bright tomato, ginger and green chilli masala. Pair it with naan.", "1360.00", 28),
        ("Mutton Karahi", "Slow-cooked mutton tossed in a peppery tomato masala with ginger and coriander.", "2150.00", 35),
        ("Butter Chicken", "Charred chicken simmered in a mellow butter and tomato gravy.", "950.00", 23),
        ("Daal Chawal", "Yellow lentils with a cumin tempering, steamed basmati and a squeeze of lemon.", "370.00", 16),
        ("Chicken Haleem", "Slow-cooked chicken, lentils and wheat topped with crisp onions and lemon.", "520.00", 17),
        ("Nihari", "Beef in a slow-cooked spiced gravy with fresh ginger, lime and green chilli.", "690.00", 22),
    ],
    "Grill & Street Food": [
        ("Chicken Seekh Kabab", "Grilled minced chicken skewers with herbs and green chilli, served with mint chutney.", "670.00", 19),
        ("Chicken Tikka", "Smoky marinated chicken with lemon and a side of mint raita.", "770.00", 21),
        ("Zinger Burger", "Crispy chicken fillet, crunchy lettuce and pepper mayo in a soft bun.", "620.00", 16),
        ("Beef Burger", "Seared beef patty with cheddar, tomato, pickles and house sauce.", "720.00", 19),
        ("Chicken Shawarma", "Spiced chicken, pickles and garlic sauce wrapped in warm flatbread.", "410.00", 13),
    ],
    "Pizza & Pasta": [
        ("Chicken Fajita Pizza", "Oven-baked pizza topped with fajita chicken, capsicum, onions and mozzarella.", "1490.00", 25),
        ("Margherita Pizza", "Tomato, mozzarella and basil on a hand-stretched base.", "1210.00", 22),
        ("Creamy Alfredo Pasta", "Fettuccine coated in a creamy Parmesan and garlic sauce.", "990.00", 19),
    ],
    "Sample Sides and Drinks": [
        ("Crispy Potato Wedges", "Thick-cut potato wedges in a peppery seasoning, served with a tangy dip.", "250.00", 14),
        ("Mint Lemonade", "Lemon juice shaken cold with fresh mint. A bright match for grilled dishes.", "180.00", 8),
        ("Mango Lassi", "Chilled mango and yogurt blended into a thick, lightly sweet drink.", "220.00", 8),
        ("French Fries", "Golden shoestring fries with sea salt and ketchup.", "250.00", 12),
        ("Samosa (2 pcs)", "Two crisp pastry parcels filled with spiced potatoes and peas.", "190.00", 13),
        ("Garlic Naan", "Soft tandoor-style flatbread brushed with garlic butter and herbs.", "110.00", 9),
    ],
    "Desserts": [
        ("Gulab Jamun", "Soft milk dumplings soaked in cardamom-scented syrup.", "280.00", 10),
        ("Kheer", "Chilled rice pudding with cardamom and a pistachio topping.", "340.00", 10),
    ],
}


CATEGORY_DESCRIPTIONS = {
    "Sample Mains": "Three kitchen favorites, from spiced rice dishes to a grilled chicken wrap.",
    "Rice & Curries": "Comforting basmati dishes, slow-cooked curries and lentils.",
    "Grill & Street Food": "Charcoal-inspired plates, wraps and burgers.",
    "Pizza & Pasta": "Oven-baked pizzas and creamy pasta.",
    "Sample Sides and Drinks": "Crisp sides, fresh flatbread and cold drinks.",
    "Desserts": "Finish with traditional sweets and chilled rice pudding.",
}


URDU_CATEGORIES = {
    "Sample Mains": "خاص کھانے", "Rice & Curries": "چاول اور سالن", "Grill & Street Food": "گرل اور اسٹریٹ فوڈ",
    "Pizza & Pasta": "پیزا اور پاستا", "Sample Sides and Drinks": "سائیڈز اور مشروبات", "Desserts": "میٹھے",
}

URDU_NAMES = {
    "Chicken Biryani": "چکن بریانی", "Chickpea Rice Bowl": "چنے اور چاول", "Grilled Chicken Wrap": "گرلڈ چکن ریپ",
    "Beef Biryani": "بیف بریانی", "Chicken Pulao": "چکن پلاؤ", "Chicken Karahi": "چکن کڑاہی",
    "Mutton Karahi": "مٹن کڑاہی", "Butter Chicken": "بٹر چکن", "Daal Chawal": "دال چاول",
    "Chicken Haleem": "چکن حلیم", "Nihari": "نہاری", "Chicken Seekh Kabab": "چکن سیخ کباب",
    "Chicken Tikka": "چکن تکہ", "Zinger Burger": "زنگر برگر", "Beef Burger": "بیف برگر",
    "Chicken Shawarma": "چکن شاورما", "Chicken Fajita Pizza": "چکن فاہیتا پیزا",
    "Margherita Pizza": "مارگریٹا پیزا", "Creamy Alfredo Pasta": "کریمی الفریڈو پاستا",
    "Crispy Potato Wedges": "خستہ آلو", "Mint Lemonade": "پودینے کی لیمونیڈ", "Mango Lassi": "آم کی لسی",
    "French Fries": "فرینچ فرائز", "Samosa (2 pcs)": "سموسے (دو عدد)", "Garlic Naan": "لہسن والا نان",
    "Gulab Jamun": "گلاب جامن", "Kheer": "کھیر",
}

SHOWCASE = {
    "Chicken Biryani": {"is_featured": True, "spice_level": "MEDIUM",
                        "description_ur": "مصالحے دار چکن اور باسمتی چاول، خستہ پیاز اور ٹھنڈے رائتے کے ساتھ۔"},
    "Chicken Karahi": {"is_featured": True, "spice_level": "HOT",
                       "description_ur": "ٹماٹر، ادرک اور ہری مرچ کے مصالحے میں پکا چکن۔ نان کے ساتھ آزمائیں۔"},
    "Chicken Tikka": {"is_featured": True, "spice_level": "MEDIUM",
                      "description_ur": "لیموں اور پودینے کے رائتے کے ساتھ دھواں دار چکن تکہ۔"},
    "Butter Chicken": {"is_featured": True, "spice_level": "MILD",
                       "description_ur": "مکھن اور ٹماٹر کی ملائم گریوی میں پکا چکن۔"},
    "Mango Lassi": {"pairing_role": "DRINK", "description_ur": "آم اور دہی کی ٹھنڈی، گاڑھی لسی۔"},
    "Mint Lemonade": {"pairing_role": "DRINK"},
    "Garlic Naan": {"pairing_role": "SIDE", "description_ur": "لہسن، مکھن اور جڑی بوٹیوں والا نرم نان۔"},
    "French Fries": {"pairing_role": "SIDE"},
    "Crispy Potato Wedges": {"pairing_role": "SIDE"},
    "Samosa (2 pcs)": {"pairing_role": "SIDE", "serving_size": "2 pieces"},
}


def add_sample_photo(product, name):
    filename = "chicken-karahi-kskhh.webp" if name == "Chicken Karahi" else f"{slugify(name)}.webp"
    photo = PHOTOS / filename
    if photo.is_file():
        with photo.open("rb") as file:
            ProductImage.objects.create(product=product, image=File(file, name=photo.name),
                                        alt_text=name, is_primary=True)


class Command(BaseCommand):
    help = "Add a local sample catalog and optional announcements for previewing Happetite."

    def add_arguments(self, parser):
        parser.add_argument("--if-empty", action="store_true", help="Skip if this database already contains products.")

    @transaction.atomic
    def handle(self, *args, **options):
        if settings.SETTINGS_MODULE != "config.settings.dev":
            raise CommandError("The sample menu is available with config.settings.dev only.")
        Restaurant.load()
        Restaurant.objects.select_for_update().get(pk=1)
        if options["if_empty"] and Product.objects.exists():
            return

        created = 0
        for category_name, items in MENU.items():
            category = Category.objects.filter(name__iexact=category_name, is_archived=False).first()
            if category is None:
                if Category.objects.filter(name__iexact=category_name).exists():
                    continue
                category = Category.objects.create(name=category_name, name_ur=URDU_CATEGORIES[category_name], description=CATEGORY_DESCRIPTIONS[category_name])
            for name, description, price, minutes in items:
                metadata = {"name_ur": URDU_NAMES[name], **SHOWCASE.get(name, {})}
                existing = category.products.filter(name__iexact=name).first()
                if existing:
                    # Only add missing wording to a known sample. Keep staff choices such as featured status.
                    if existing.description == description and not existing.name_ur:
                        updates = {field: value for field, value in metadata.items()
                                   if field != "is_featured" and not getattr(existing, field)}
                        category.products.filter(pk=existing.pk).update(**updates)
                    if existing.description == description and not existing.images.exists():
                        add_sample_photo(existing, name)
                    continue
                product = Product.objects.create(category=category, name=name, description=description,
                                                 price=Decimal(price), preparation_minutes=minutes, **metadata)
                Inventory.objects.create(product=product, quantity=20)
                add_sample_photo(product, name)
                created += 1

        owner = User.objects.filter(role=Role.ADMIN, is_active=True).order_by("id").first()
        if owner:
            for title, body, audience in (
                ("Sample menu ready", "Try the sample dishes, from biryani and karahi to pizza and desserts.", Audience.ALL),
                ("Track your delivery", "Open Track order after checkout to follow your order and see your delivery code.", Audience.CUSTOMERS),
            ):
                announcement, _ = Announcement.objects.get_or_create(
                    title=title, audience=audience, defaults={"body": body, "created_by": owner},
                )
                dispatch_if_due(announcement.id)
        self.stdout.write(self.style.SUCCESS(f"Added {created} sample products. Existing dishes and stock were kept."))
