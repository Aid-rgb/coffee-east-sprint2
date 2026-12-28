"""Декларативные модели Django ORM, соответствующие физической схеме БД Sprint 2 (15 таблиц)."""
from django.db import models
from django.db.models import Q


class Branch(models.Model):
    id = models.CharField(max_length=32, primary_key=True)
    address = models.CharField(max_length=150)
    city = models.CharField(max_length=80)

    class Meta:
        db_table = "branches"


class BranchHours(models.Model):
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, db_column="branch_id")
    weekday = models.PositiveSmallIntegerField()
    opens_min = models.PositiveSmallIntegerField()
    closes_min = models.PositiveSmallIntegerField()

    class Meta:
        db_table = "branch_hours"
        constraints = [
            models.UniqueConstraint(fields=["branch", "weekday"], name="uq_branch_weekday"),
            models.CheckConstraint(check=Q(opens_min__lt=models.F("closes_min")), name="chk_branch_hours_order"),
        ]


class User(models.Model):
    ROLE_CHOICES = [("customer", "Клиент"), ("barista", "Бариста"), ("admin", "Администратор")]
    display_name = models.CharField(max_length=100)
    email = models.EmailField(max_length=150, unique=True, null=True, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES)
    branch = models.ForeignKey(Branch, null=True, blank=True, on_delete=models.SET_NULL, db_column="branch_id")

    class Meta:
        db_table = "users"
        constraints = [
            models.CheckConstraint(
                check=(Q(role="barista", branch__isnull=False) | Q(role__in=["customer", "admin"], branch__isnull=True)),
                name="chk_user_role_branch",
            )
        ]


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)

    class Meta:
        db_table = "categories"


class Product(models.Model):
    id = models.CharField(max_length=80, primary_key=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, db_column="category_id")
    name = models.CharField(max_length=160)
    description = models.TextField(default="", blank=True)
    image = models.CharField(max_length=255, null=True, blank=True)
    source = models.CharField(max_length=120, null=True, blank=True)
    allergens_json = models.JSONField(default=list)

    class Meta:
        db_table = "products"


class MenuEntry(models.Model):
    branch = models.ForeignKey(Branch, on_delete=models.CASCADE, db_column="branch_id")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, db_column="product_id")
    base_price_kop = models.PositiveIntegerField()
    available = models.BooleanField(default=True)

    class Meta:
        db_table = "menu_entries"
        constraints = [
            models.UniqueConstraint(fields=["branch", "product"], name="uq_branch_product"),
        ]


class Variant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, db_column="product_id")
    variant_index = models.PositiveSmallIntegerField()
    label = models.CharField(max_length=80)
    price_kop = models.PositiveIntegerField()

    class Meta:
        db_table = "variants"
        constraints = [
            models.UniqueConstraint(fields=["product", "variant_index"], name="uq_product_variant"),
        ]


class ModifierGroup(models.Model):
    PRICING_MODES = [("absolute", "Absolute"), ("delta", "Delta"), ("free", "Free")]
    product = models.ForeignKey(Product, on_delete=models.CASCADE, db_column="product_id")
    slug = models.CharField(max_length=64)
    label = models.CharField(max_length=120)
    position = models.PositiveSmallIntegerField()
    pricing_mode = models.CharField(max_length=16, choices=PRICING_MODES)
    min_count = models.PositiveSmallIntegerField(default=0)
    max_count = models.PositiveSmallIntegerField(default=1)
    visible_when_json = models.JSONField(null=True, blank=True)
    default_option_id = models.CharField(max_length=80, null=True, blank=True)

    class Meta:
        db_table = "modifier_groups"
        constraints = [
            models.UniqueConstraint(fields=["product", "slug"], name="uq_product_group_slug"),
            models.UniqueConstraint(fields=["product", "position"], name="uq_product_group_pos"),
        ]


class ModifierOption(models.Model):
    id = models.CharField(max_length=80, primary_key=True)
    label = models.CharField(max_length=120)
    price_kop = models.IntegerField()

    class Meta:
        db_table = "modifier_options"


class GroupOption(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, db_column="product_id")
    group_slug = models.CharField(max_length=64)
    option = models.ForeignKey(ModifierOption, on_delete=models.PROTECT, db_column="option_id")
    position = models.PositiveSmallIntegerField()
    enabled = models.BooleanField(default=True)

    class Meta:
        db_table = "group_options"
        constraints = [
            models.UniqueConstraint(fields=["product", "group_slug", "option"], name="uq_group_option"),
        ]


class Order(models.Model):
    STATUS_CHOICES = [
        ("new", "Принят"),
        ("preparing", "Готовится"),
        ("ready", "Готов к выдаче"),
        ("completed", "Выдан"),
        ("cancelled", "Отменён"),
    ]
    public_code = models.CharField(max_length=32, unique=True)
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT, db_column="branch_id")
    customer = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, db_column="customer_id")
    customer_name = models.CharField(max_length=50)
    phone = models.CharField(max_length=20)
    method = models.CharField(max_length=16)
    pickup_mode = models.CharField(max_length=16)
    scheduled_at = models.DateTimeField(null=True, blank=True)
    comment = models.CharField(max_length=300, default="", blank=True)
    offer_accepted = models.BooleanField(default=True)
    personal_consent = models.BooleanField(default=True)
    consent_revision = models.CharField(max_length=32)
    consent_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="new")
    total_kop = models.PositiveIntegerField()

    class Meta:
        db_table = "orders"


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE, db_column="order_id")
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT, db_column="branch_id")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, db_column="product_id")
    variant_index = models.PositiveSmallIntegerField(null=True, blank=True)
    product_name = models.CharField(max_length=160)
    variant_label = models.CharField(max_length=80, default="", blank=True)
    quantity = models.PositiveSmallIntegerField()
    base_price_kop = models.PositiveIntegerField()
    unit_price_kop = models.PositiveIntegerField()
    note = models.CharField(max_length=200, default="", blank=True)

    class Meta:
        db_table = "order_items"


class OrderItemOption(models.Model):
    order_item = models.ForeignKey(OrderItem, related_name="options", on_delete=models.CASCADE, db_column="order_item_id")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, db_column="product_id")
    group_slug = models.CharField(max_length=64)
    option = models.ForeignKey(ModifierOption, on_delete=models.PROTECT, db_column="option_id")
    option_label = models.CharField(max_length=120)
    price_kop = models.IntegerField()
    pricing_mode = models.CharField(max_length=16)

    class Meta:
        db_table = "order_item_options"
        constraints = [
            models.UniqueConstraint(fields=["order_item", "group_slug", "option"], name="uq_order_item_option"),
        ]


class Payment(models.Model):
    order = models.ForeignKey(Order, related_name="payments", on_delete=models.CASCADE, db_column="order_id")
    provider = models.CharField(max_length=40)
    external_id = models.CharField(max_length=80, unique=True)
    status = models.CharField(max_length=16)
    amount_kop = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "payments"
        constraints = [
            models.UniqueConstraint(
                fields=["order"],
                condition=Q(status="succeeded"),
                name="idx_payments_one_success",
            )
        ]


class OrderStatusHistory(models.Model):
    order = models.ForeignKey(Order, related_name="status_history", on_delete=models.CASCADE, db_column="order_id")
    status = models.CharField(max_length=16)
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "order_status_history"
