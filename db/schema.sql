PRAGMA foreign_keys = ON;
PRAGMA user_version = 1;

CREATE TABLE branches (
    id TEXT PRIMARY KEY, address TEXT NOT NULL, city TEXT NOT NULL
);
CREATE TABLE branch_hours (
    branch_id TEXT NOT NULL REFERENCES branches(id),
    weekday INTEGER NOT NULL CHECK(weekday BETWEEN 0 AND 6),
    opens_min INTEGER NOT NULL CHECK(opens_min BETWEEN 0 AND 1439),
    closes_min INTEGER NOT NULL CHECK(closes_min BETWEEN 1 AND 1440),
    PRIMARY KEY(branch_id,weekday), CHECK(opens_min < closes_min)
);
CREATE TABLE users (
    id INTEGER PRIMARY KEY, display_name TEXT NOT NULL, email TEXT UNIQUE,
    role TEXT NOT NULL CHECK(role IN ('customer','barista','admin')),
    branch_id TEXT REFERENCES branches(id),
    CHECK((role='barista' AND branch_id IS NOT NULL) OR
          (role IN ('customer','admin') AND branch_id IS NULL))
);
CREATE TABLE categories (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE
);
CREATE TABLE products (
    id TEXT PRIMARY KEY, category_id INTEGER NOT NULL REFERENCES categories(id),
    name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', image TEXT,
    source TEXT, allergens_json TEXT NOT NULL DEFAULT '[]'
);
CREATE TABLE menu_entries (
    branch_id TEXT NOT NULL REFERENCES branches(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    base_price_kop INTEGER NOT NULL CHECK(base_price_kop >= 0),
    available INTEGER NOT NULL CHECK(available IN (0,1)),
    PRIMARY KEY (branch_id, product_id)
);
CREATE TABLE variants (
    product_id TEXT NOT NULL REFERENCES products(id),
    variant_index INTEGER NOT NULL CHECK(variant_index >= 0),
    label TEXT NOT NULL, price_kop INTEGER NOT NULL CHECK(price_kop >= 0),
    PRIMARY KEY(product_id, variant_index)
);
CREATE TABLE modifier_groups (
    product_id TEXT NOT NULL REFERENCES products(id),
    slug TEXT NOT NULL, label TEXT NOT NULL, position INTEGER NOT NULL,
    pricing_mode TEXT NOT NULL CHECK(pricing_mode IN ('absolute','delta','free')),
    min_count INTEGER NOT NULL CHECK(min_count >= 0),
    max_count INTEGER NOT NULL CHECK(max_count >= min_count),
    visible_when_json TEXT, default_option_id TEXT,
    PRIMARY KEY(product_id, slug), UNIQUE(product_id, position)
);
CREATE TABLE modifier_options (
    id TEXT PRIMARY KEY, label TEXT NOT NULL, price_kop INTEGER NOT NULL
);
CREATE TABLE group_options (
    product_id TEXT NOT NULL, group_slug TEXT NOT NULL,
    option_id TEXT NOT NULL REFERENCES modifier_options(id),
    position INTEGER NOT NULL, enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
    PRIMARY KEY(product_id, group_slug, option_id),
    FOREIGN KEY(product_id, group_slug) REFERENCES modifier_groups(product_id, slug)
);
CREATE TABLE orders (
    id INTEGER PRIMARY KEY, public_code TEXT NOT NULL UNIQUE,
    branch_id TEXT NOT NULL REFERENCES branches(id),
    customer_id INTEGER REFERENCES users(id),
    customer_name TEXT NOT NULL CHECK(length(trim(customer_name)) BETWEEN 1 AND 50),
    phone TEXT NOT NULL CHECK(length(phone) BETWEEN 10 AND 20),
    method TEXT NOT NULL CHECK(method IN ('takeaway','inCafe')),
    pickup_mode TEXT NOT NULL CHECK(pickup_mode IN ('asap','scheduled')),
    scheduled_at TEXT,
    comment TEXT NOT NULL DEFAULT '' CHECK(length(comment) <= 300),
    offer_accepted INTEGER NOT NULL CHECK(offer_accepted = 1),
    personal_consent INTEGER NOT NULL CHECK(personal_consent = 1),
    consent_revision TEXT NOT NULL, consent_at TEXT NOT NULL, created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','preparing','ready','completed','cancelled')),
    total_kop INTEGER NOT NULL CHECK(total_kop >= 0),
    UNIQUE(id, branch_id),
    CHECK((pickup_mode='asap' AND scheduled_at IS NULL) OR
          (pickup_mode='scheduled' AND scheduled_at IS NOT NULL))
);
CREATE TABLE order_items (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, branch_id TEXT NOT NULL,
    product_id TEXT NOT NULL, variant_index INTEGER,
    product_name TEXT NOT NULL, variant_label TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 20),
    base_price_kop INTEGER NOT NULL CHECK(base_price_kop >= 0),
    unit_price_kop INTEGER NOT NULL CHECK(unit_price_kop >= 0),
    note TEXT NOT NULL DEFAULT '' CHECK(length(note) <= 200),
    UNIQUE(id, product_id),
    FOREIGN KEY(order_id, branch_id) REFERENCES orders(id, branch_id),
    FOREIGN KEY(branch_id, product_id) REFERENCES menu_entries(branch_id, product_id),
    FOREIGN KEY(product_id, variant_index) REFERENCES variants(product_id, variant_index)
);
CREATE TABLE order_item_options (
    order_item_id INTEGER NOT NULL, product_id TEXT NOT NULL, group_slug TEXT NOT NULL,
    option_id TEXT NOT NULL, option_label TEXT NOT NULL, price_kop INTEGER NOT NULL,
    pricing_mode TEXT NOT NULL CHECK(pricing_mode IN ('absolute','delta','free')),
    PRIMARY KEY(order_item_id, group_slug, option_id),
    FOREIGN KEY(order_item_id, product_id) REFERENCES order_items(id, product_id),
    FOREIGN KEY(product_id, group_slug, option_id) REFERENCES group_options(product_id, group_slug, option_id)
);
CREATE TABLE payments (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    provider TEXT NOT NULL, external_id TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK(status IN ('pending','succeeded','failed')),
    amount_kop INTEGER NOT NULL CHECK(amount_kop >= 0),
    created_at TEXT NOT NULL, paid_at TEXT,
    CHECK((status='succeeded' AND paid_at IS NOT NULL) OR
          (status!='succeeded' AND paid_at IS NULL))
);
CREATE UNIQUE INDEX idx_payments_one_success ON payments(order_id) WHERE status='succeeded';
CREATE INDEX idx_payments_order ON payments(order_id,status);
CREATE TABLE order_status_history (
    id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
    status TEXT NOT NULL CHECK(status IN ('new','preparing','ready','completed','cancelled')),
    changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_menu_branch_available ON menu_entries(branch_id, available);
CREATE INDEX idx_orders_queue ON orders(branch_id, status, created_at);
CREATE INDEX idx_items_order ON order_items(order_id);
CREATE INDEX idx_history_order ON order_status_history(order_id);
CREATE TRIGGER order_initial_status AFTER INSERT ON orders
BEGIN
    INSERT INTO order_status_history(order_id,status,changed_at)
    VALUES(NEW.id, NEW.status, NEW.created_at);
END;
CREATE TRIGGER order_status_guard BEFORE UPDATE OF status ON orders
WHEN OLD.status != NEW.status AND NOT (
    (OLD.status='new' AND NEW.status IN ('preparing','cancelled')) OR
    (OLD.status='preparing' AND NEW.status IN ('ready','cancelled')) OR
    (OLD.status='ready' AND NEW.status='completed')
)
BEGIN SELECT RAISE(ABORT, 'Invalid order status transition'); END;
CREATE TRIGGER order_paid_guard BEFORE UPDATE OF status ON orders
WHEN OLD.status='new' AND NEW.status='preparing' AND NOT EXISTS (
    SELECT 1 FROM payments p WHERE p.order_id=NEW.id AND p.status='succeeded'
    AND p.amount_kop=NEW.total_kop
)
BEGIN SELECT RAISE(ABORT, 'Order has no confirmed payment'); END;
CREATE TRIGGER customer_role_guard BEFORE INSERT ON orders
WHEN NEW.customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM users u WHERE u.id=NEW.customer_id AND u.role='customer'
)
BEGIN SELECT RAISE(ABORT, 'Expected customer role'); END;
CREATE TRIGGER order_status_log AFTER UPDATE OF status ON orders
WHEN OLD.status != NEW.status
BEGIN INSERT INTO order_status_history(order_id,status) VALUES(NEW.id,NEW.status); END;

CREATE VIEW v_branch_menu AS
SELECT m.branch_id, p.id product_id, p.name, c.name category, m.base_price_kop, m.available
FROM menu_entries m JOIN products p ON p.id=m.product_id
JOIN categories c ON c.id=p.category_id;
CREATE VIEW v_order_total_check AS
SELECT o.id, o.public_code, o.total_kop stored_total_kop,
       COALESCE(SUM(i.quantity*i.unit_price_kop),0) calculated_total_kop
FROM orders o LEFT JOIN order_items i ON i.order_id=o.id GROUP BY o.id;
