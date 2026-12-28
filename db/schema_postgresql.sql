-- Физическая модель БД ИС предзаказа «Coffee East» для СУБД PostgreSQL 16+
-- Полностью эквивалентна локальному контуру SQLite (db/schema.sql) и соответствует BPMN 2.0.

BEGIN;

CREATE TABLE branches (
    id VARCHAR(32) PRIMARY KEY,
    address VARCHAR(150) NOT NULL,
    city VARCHAR(80) NOT NULL
);

CREATE TABLE branch_hours (
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    weekday SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6),
    opens_min SMALLINT NOT NULL CHECK (opens_min BETWEEN 0 AND 1439),
    closes_min SMALLINT NOT NULL CHECK (closes_min BETWEEN 1 AND 1440),
    PRIMARY KEY (branch_id, weekday),
    CHECK (opens_min < closes_min)
);

CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    display_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('customer', 'barista', 'admin')),
    branch_id VARCHAR(32) REFERENCES branches(id),
    CHECK (
        (role = 'barista' AND branch_id IS NOT NULL) OR
        (role IN ('customer', 'admin') AND branch_id IS NULL)
    )
);

CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE products (
    id VARCHAR(80) PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id),
    name VARCHAR(160) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image VARCHAR(255),
    source VARCHAR(120),
    allergens_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE menu_entries (
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    product_id VARCHAR(80) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    base_price_kop INTEGER NOT NULL CHECK (base_price_kop >= 0),
    available BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (branch_id, product_id)
);

CREATE TABLE variants (
    product_id VARCHAR(80) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    variant_index SMALLINT NOT NULL CHECK (variant_index >= 0),
    label VARCHAR(80) NOT NULL,
    price_kop INTEGER NOT NULL CHECK (price_kop >= 0),
    PRIMARY KEY (product_id, variant_index)
);

CREATE TABLE modifier_groups (
    product_id VARCHAR(80) NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    slug VARCHAR(64) NOT NULL,
    label VARCHAR(120) NOT NULL,
    position SMALLINT NOT NULL,
    pricing_mode VARCHAR(16) NOT NULL CHECK (pricing_mode IN ('absolute', 'delta', 'free')),
    min_count SMALLINT NOT NULL CHECK (min_count >= 0),
    max_count SMALLINT NOT NULL CHECK (max_count >= min_count),
    visible_when_json JSONB,
    default_option_id VARCHAR(80),
    PRIMARY KEY (product_id, slug),
    UNIQUE (product_id, position)
);

CREATE TABLE modifier_options (
    id VARCHAR(80) PRIMARY KEY,
    label VARCHAR(120) NOT NULL,
    price_kop INTEGER NOT NULL
);

CREATE TABLE group_options (
    product_id VARCHAR(80) NOT NULL,
    group_slug VARCHAR(64) NOT NULL,
    option_id VARCHAR(80) NOT NULL REFERENCES modifier_options(id),
    position SMALLINT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (product_id, group_slug, option_id),
    FOREIGN KEY (product_id, group_slug) REFERENCES modifier_groups(product_id, slug) ON DELETE CASCADE
);

CREATE TABLE orders (
    id BIGSERIAL PRIMARY KEY,
    public_code VARCHAR(32) NOT NULL UNIQUE,
    branch_id VARCHAR(32) NOT NULL REFERENCES branches(id),
    customer_id BIGINT REFERENCES users(id),
    customer_name VARCHAR(50) NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 1 AND 50),
    phone VARCHAR(20) NOT NULL CHECK (length(phone) BETWEEN 10 AND 20),
    method VARCHAR(16) NOT NULL CHECK (method IN ('takeaway', 'inCafe')),
    pickup_mode VARCHAR(16) NOT NULL CHECK (pickup_mode IN ('asap', 'scheduled')),
    scheduled_at TIMESTAMPTZ,
    comment VARCHAR(300) NOT NULL DEFAULT '',
    offer_accepted BOOLEAN NOT NULL CHECK (offer_accepted = TRUE),
    personal_consent BOOLEAN NOT NULL CHECK (personal_consent = TRUE),
    consent_revision VARCHAR(32) NOT NULL,
    consent_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(16) NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'preparing', 'ready', 'completed', 'cancelled')),
    total_kop INTEGER NOT NULL CHECK (total_kop >= 0),
    UNIQUE (id, branch_id),
    CHECK (
        (pickup_mode = 'asap' AND scheduled_at IS NULL) OR
        (pickup_mode = 'scheduled' AND scheduled_at IS NOT NULL)
    )
);

CREATE TABLE order_items (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL,
    branch_id VARCHAR(32) NOT NULL,
    product_id VARCHAR(80) NOT NULL,
    variant_index SMALLINT,
    product_name VARCHAR(160) NOT NULL,
    variant_label VARCHAR(80) NOT NULL DEFAULT '',
    quantity SMALLINT NOT NULL CHECK (quantity BETWEEN 1 AND 20),
    base_price_kop INTEGER NOT NULL CHECK (base_price_kop >= 0),
    unit_price_kop INTEGER NOT NULL CHECK (unit_price_kop >= 0),
    note VARCHAR(200) NOT NULL DEFAULT '',
    UNIQUE (id, product_id),
    FOREIGN KEY (order_id, branch_id) REFERENCES orders(id, branch_id) ON DELETE CASCADE,
    FOREIGN KEY (branch_id, product_id) REFERENCES menu_entries(branch_id, product_id),
    FOREIGN KEY (product_id, variant_index) REFERENCES variants(product_id, variant_index)
);

CREATE TABLE order_item_options (
    order_item_id BIGINT NOT NULL,
    product_id VARCHAR(80) NOT NULL,
    group_slug VARCHAR(64) NOT NULL,
    option_id VARCHAR(80) NOT NULL,
    option_label VARCHAR(120) NOT NULL,
    price_kop INTEGER NOT NULL,
    pricing_mode VARCHAR(16) NOT NULL CHECK (pricing_mode IN ('absolute', 'delta', 'free')),
    PRIMARY KEY (order_item_id, group_slug, option_id),
    FOREIGN KEY (order_item_id, product_id) REFERENCES order_items(id, product_id) ON DELETE CASCADE,
    FOREIGN KEY (product_id, group_slug, option_id) REFERENCES group_options(product_id, group_slug, option_id)
);

CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    provider VARCHAR(40) NOT NULL,
    external_id VARCHAR(80) NOT NULL UNIQUE,
    status VARCHAR(16) NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed')),
    amount_kop INTEGER NOT NULL CHECK (amount_kop >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ,
    CHECK (
        (status = 'succeeded' AND paid_at IS NOT NULL) OR
        (status <> 'succeeded' AND paid_at IS NULL)
    )
);

CREATE UNIQUE INDEX idx_payments_one_success ON payments(order_id) WHERE status = 'succeeded';
CREATE INDEX idx_payments_order ON payments(order_id, status);

CREATE TABLE order_status_history (
    id BIGSERIAL PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL CHECK (status IN ('new', 'preparing', 'ready', 'completed', 'cancelled')),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_menu_branch_available ON menu_entries(branch_id, available);
CREATE INDEX idx_orders_queue ON orders(branch_id, status, created_at);
CREATE INDEX idx_items_order ON order_items(order_id);
CREATE INDEX idx_history_order ON order_status_history(order_id);

-- Триггерные функции контроля переходов BPMN 2.0
CREATE OR REPLACE FUNCTION trg_order_initial_status_fn() RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO order_status_history(order_id, status, changed_at)
    VALUES (NEW.id, NEW.status, NEW.created_at);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_initial_status
AFTER INSERT ON orders
FOR EACH ROW EXECUTE FUNCTION trg_order_initial_status_fn();

CREATE OR REPLACE FUNCTION trg_order_status_guard_fn() RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status <> NEW.status THEN
        IF NOT (
            (OLD.status = 'new' AND NEW.status IN ('preparing', 'cancelled')) OR
            (OLD.status = 'preparing' AND NEW.status IN ('ready', 'cancelled')) OR
            (OLD.status = 'ready' AND NEW.status = 'completed')
        ) THEN
            RAISE EXCEPTION 'Invalid order status transition: % -> %', OLD.status, NEW.status;
        END IF;

        IF OLD.status = 'new' AND NEW.status = 'preparing' AND NOT EXISTS (
            SELECT 1 FROM payments p
            WHERE p.order_id = NEW.id AND p.status = 'succeeded' AND p.amount_kop = NEW.total_kop
        ) THEN
            RAISE EXCEPTION 'Order % has no confirmed payment', NEW.public_code;
        END IF;

        INSERT INTO order_status_history(order_id, status, changed_at)
        VALUES (NEW.id, NEW.status, NOW());
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_status_and_paid_guard
BEFORE UPDATE OF status ON orders
FOR EACH ROW EXECUTE FUNCTION trg_order_status_guard_fn();

CREATE VIEW v_branch_menu AS
SELECT m.branch_id, p.id AS product_id, p.name, c.name AS category, m.base_price_kop, m.available
FROM menu_entries m
JOIN products p ON p.id = m.product_id
JOIN categories c ON c.id = p.category_id;

CREATE VIEW v_order_total_check AS
SELECT o.id, o.public_code, o.total_kop AS stored_total_kop,
       COALESCE(SUM(i.quantity * i.unit_price_kop), 0) AS calculated_total_kop
FROM orders o
LEFT JOIN order_items i ON i.order_id = o.id
GROUP BY o.id;

COMMIT;
