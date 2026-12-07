-- ============================================================
-- TuFarmacia Pro v3 — Schema PostgreSQL Profesional Completo
-- 18 tablas · 6 dominios · triggers · índices · vistas
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- ============================================================
-- ENUMS
-- ============================================================
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('super_admin','admin','empleado','farmaceutico','user'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE order_status AS ENUM ('Borrador','Pendiente','Confirmado','En preparación','Enviado','Entregado','Cancelado','Devuelto'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE purchase_status AS ENUM ('Borrador','Enviada','Parcial','Recibida','Cancelada'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method AS ENUM ('card','cash','transfer','check','credit'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_status AS ENUM ('pending','paid','failed','refunded','partial'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE movement_type AS ENUM ('sale','purchase','restock','adjustment','return','return_supplier','expired','damaged','transfer'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE alert_type AS ENUM ('low_stock','out_of_stock','expiry_soon','expired','reorder_point'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE audit_action AS ENUM ('INSERT','UPDATE','DELETE','LOGIN','LOGOUT','EXPORT','PRINT','ACCESS_DENIED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- FUNCIÓN SHARED: updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- DOMINIO 1 — IDENTIDAD Y ACCESO
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            VARCHAR(100) NOT NULL,
  email           VARCHAR(255) UNIQUE NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  role            user_role NOT NULL DEFAULT 'user',
  phone           VARCHAR(25),
  address         TEXT,
  avatar_url      TEXT,
  employee_id     VARCHAR(30),
  license_number  VARCHAR(50),
  hired_at        DATE,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at   TIMESTAMPTZ,
  login_count     INTEGER NOT NULL DEFAULT 0,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email  ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role   ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_active ON users(is_active);
DO $$ BEGIN CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  device     VARCHAR(200),
  ip_address INET,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rt_user    ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_rt_expires ON refresh_tokens(expires_at);

-- ============================================================
-- DOMINIO 2 — CATÁLOGO DE PRODUCTOS
-- ============================================================
CREATE TABLE IF NOT EXISTS categories (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id   UUID REFERENCES categories(id) ON DELETE SET NULL,
  name        VARCHAR(100) NOT NULL,
  slug        VARCHAR(110) UNIQUE NOT NULL,
  description TEXT,
  emoji       VARCHAR(10) DEFAULT '💊',
  image_url   TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cat_parent ON categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_cat_slug   ON categories(slug);
DO $$ BEGIN CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON categories FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS products (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sku                   VARCHAR(60)  UNIQUE NOT NULL,
  barcode               VARCHAR(60)  UNIQUE,
  name                  VARCHAR(200) NOT NULL,
  generic_name          VARCHAR(200),
  active_ingredient     VARCHAR(200),
  presentation          VARCHAR(200),
  indications           TEXT,
  dci_id                VARCHAR(120),
  description           TEXT,
  category              VARCHAR(100) NOT NULL DEFAULT 'Analgésicos',
  category_id           UUID REFERENCES categories(id) ON DELETE SET NULL,
  cost_price            NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  price                 NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  sale_price            NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
  tax_rate_pct          NUMERIC(5,2)  NOT NULL DEFAULT 18.00,
  stock                 INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_min             INTEGER NOT NULL DEFAULT 5,
  stock_max             INTEGER NOT NULL DEFAULT 200,
  low_stock_threshold   INTEGER NOT NULL DEFAULT 15,
  lot_number            VARCHAR(60),
  expiry_date           DATE,
  supplier              VARCHAR(200),
  image_url             TEXT,
  requires_prescription BOOLEAN NOT NULL DEFAULT FALSE,
  controlled_substance  BOOLEAN NOT NULL DEFAULT FALSE,
  dosage_form           VARCHAR(60),
  strength              VARCHAR(60),
  manufacturer          VARCHAR(200),
  country_of_origin     VARCHAR(60),
  emoji                 VARCHAR(10) DEFAULT '',
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured           BOOLEAN NOT NULL DEFAULT FALSE,
  created_by            UUID REFERENCES users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_prod_sku      ON products(sku);
CREATE INDEX IF NOT EXISTS idx_prod_barcode  ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_prod_category ON products(category);

-- Sincronizar price <-> sale_price y category <-> categories automáticamente
CREATE OR REPLACE FUNCTION fn_sync_product_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.price IS NULL OR NEW.price = 0 THEN
    NEW.price := COALESCE(NEW.sale_price, 0);
  END IF;
  IF NEW.sale_price IS NULL OR NEW.sale_price = 0 THEN
    NEW.sale_price := COALESCE(NEW.price, 0);
  ELSIF TG_OP = 'UPDATE' AND NEW.price IS DISTINCT FROM OLD.price THEN
    NEW.sale_price := NEW.price;
  END IF;
  IF NEW.category_id IS NULL AND NEW.category IS NOT NULL THEN
    SELECT id INTO NEW.category_id FROM categories WHERE LOWER(name) = LOWER(NEW.category) LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_products_sync_fields ON products;
CREATE TRIGGER trg_products_sync_fields
  BEFORE INSERT OR UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION fn_sync_product_fields();
CREATE INDEX IF NOT EXISTS idx_prod_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_prod_active   ON products(is_active);
CREATE INDEX IF NOT EXISTS idx_prod_stock    ON products(stock);
DO $$ BEGIN CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS product_images (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  alt_text   VARCHAR(200),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pimg_product ON product_images(product_id);

CREATE TABLE IF NOT EXISTS batches (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id       UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_number     VARCHAR(100) NOT NULL,
  quantity         INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  cost_price       NUMERIC(10,2),
  manufacture_date DATE,
  expiry_date      DATE NOT NULL,
  received_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  notes            TEXT,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, batch_number)
);
CREATE INDEX IF NOT EXISTS idx_batch_product ON batches(product_id);
CREATE INDEX IF NOT EXISTS idx_batch_expiry  ON batches(expiry_date);
CREATE INDEX IF NOT EXISTS idx_batch_active  ON batches(is_active);
DO $$ BEGIN CREATE TRIGGER trg_batches_updated_at BEFORE UPDATE ON batches FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS discount_codes (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code            VARCHAR(50) UNIQUE NOT NULL,
  description     VARCHAR(200),
  discount_type   VARCHAR(20) NOT NULL DEFAULT 'percent',
  discount_value  NUMERIC(10,2) NOT NULL CHECK (discount_value > 0),
  min_order_value NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_uses        INTEGER,
  used_count      INTEGER NOT NULL DEFAULT 0,
  valid_from      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until     TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_discount_code ON discount_codes(code);
DO $$ BEGIN CREATE TRIGGER trg_discount_codes_updated_at BEFORE UPDATE ON discount_codes FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- DOMINIO 3 — PROVEEDORES Y COMPRAS
-- ============================================================
CREATE TABLE IF NOT EXISTS suppliers (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name           VARCHAR(200) NOT NULL,
  trade_name     VARCHAR(200),
  rnc            VARCHAR(20)  UNIQUE,
  contact_name   VARCHAR(100),
  email          VARCHAR(255),
  phone          VARCHAR(25),
  phone_alt      VARCHAR(25),
  address        TEXT,
  city           VARCHAR(100),
  country        VARCHAR(60) NOT NULL DEFAULT 'República Dominicana',
  payment_terms  INTEGER NOT NULL DEFAULT 30,
  lead_time_days INTEGER NOT NULL DEFAULT 7,
  currency       VARCHAR(3)  NOT NULL DEFAULT 'DOP',
  bank_name      VARCHAR(100),
  bank_account   VARCHAR(50),
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  rating         SMALLINT CHECK (rating BETWEEN 1 AND 5),
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sup_name   ON suppliers(name);
CREATE INDEX IF NOT EXISTS idx_sup_rnc    ON suppliers(rnc);
CREATE INDEX IF NOT EXISTS idx_sup_active ON suppliers(is_active);
DO $$ BEGIN CREATE TRIGGER trg_suppliers_updated_at BEFORE UPDATE ON suppliers FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_number       VARCHAR(30) UNIQUE NOT NULL,
  supplier_id     UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  created_by      UUID REFERENCES users(id),
  received_by     UUID REFERENCES users(id),
  status          purchase_status NOT NULL DEFAULT 'Borrador',
  subtotal        NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  shipping_cost   NUMERIC(12,2) NOT NULL DEFAULT 0,
  total           NUMERIC(12,2) NOT NULL DEFAULT 0,
  expected_date   DATE,
  received_date   DATE,
  payment_method  payment_method,
  payment_status  payment_status NOT NULL DEFAULT 'pending',
  paid_at         TIMESTAMPTZ,
  notes           TEXT,
  invoice_number  VARCHAR(60),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_po_supplier ON purchase_orders(supplier_id);
CREATE INDEX IF NOT EXISTS idx_po_status   ON purchase_orders(status);
CREATE INDEX IF NOT EXISTS idx_po_number   ON purchase_orders(po_number);
CREATE INDEX IF NOT EXISTS idx_po_date     ON purchase_orders(created_at);
DO $$ BEGIN CREATE TRIGGER trg_purchase_orders_updated_at BEFORE UPDATE ON purchase_orders FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS purchase_items (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  po_id             UUID NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  product_id        UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  product_name      VARCHAR(200) NOT NULL,
  product_sku       VARCHAR(60)  NOT NULL,
  quantity_ordered  INTEGER NOT NULL CHECK (quantity_ordered > 0),
  quantity_received INTEGER NOT NULL DEFAULT 0,
  unit_cost         NUMERIC(10,2) NOT NULL CHECK (unit_cost >= 0),
  subtotal          NUMERIC(12,2) NOT NULL,
  batch_number      VARCHAR(100),
  expiry_date       DATE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pi_po      ON purchase_items(po_id);
CREATE INDEX IF NOT EXISTS idx_pi_product ON purchase_items(product_id);

-- ============================================================
-- DOMINIO 4 — VENTAS Y PEDIDOS
-- ============================================================
CREATE TABLE IF NOT EXISTS shipping_zones (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name           VARCHAR(100) UNIQUE NOT NULL,
  provinces      TEXT[],
  cost           NUMERIC(10,2) NOT NULL DEFAULT 0,
  free_from      NUMERIC(10,2),
  estimated_days SMALLINT NOT NULL DEFAULT 1,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number     VARCHAR(30) UNIQUE NOT NULL,
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_by       UUID REFERENCES users(id),
  status           order_status NOT NULL DEFAULT 'Pendiente',
  subtotal         NUMERIC(12,2) NOT NULL,
  tax_amount       NUMERIC(12,2) NOT NULL,
  shipping_amount  NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_amount  NUMERIC(12,2) NOT NULL DEFAULT 0,
  total            NUMERIC(12,2) NOT NULL,
  discount_code_id UUID REFERENCES discount_codes(id),
  delivery_name    VARCHAR(100),
  delivery_phone   VARCHAR(25),
  delivery_address TEXT,
  delivery_city    VARCHAR(100),
  delivery_sector  VARCHAR(100),
  delivery_province VARCHAR(100),
  ncf              VARCHAR(20),
  channel          VARCHAR(30) NOT NULL DEFAULT 'web',
  notes            TEXT,
  internal_notes   TEXT,
  tracking_number  VARCHAR(100),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_user    ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_number  ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_date    ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_channel ON orders(channel);
DO $$ BEGIN CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS order_items (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id            UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id          UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  batch_id            UUID REFERENCES batches(id),
  product_name        VARCHAR(200) NOT NULL,
  product_sku         VARCHAR(60)  NOT NULL,
  price_at_sale       NUMERIC(10,2) NOT NULL,
  cost_at_sale        NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_rate_pct        NUMERIC(5,2)  NOT NULL DEFAULT 18,
  quantity            INTEGER NOT NULL CHECK (quantity > 0),
  quantity_returned   INTEGER NOT NULL DEFAULT 0,
  subtotal            NUMERIC(12,2) NOT NULL,
  prescription_number VARCHAR(60),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_oi_order   ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_oi_product ON order_items(product_id);

CREATE TABLE IF NOT EXISTS payments (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id             UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  method               payment_method NOT NULL,
  status               payment_status NOT NULL DEFAULT 'pending',
  amount               NUMERIC(12,2) NOT NULL,
  amount_tendered      NUMERIC(12,2),
  change_amount        NUMERIC(12,2),
  reference_number     VARCHAR(100),
  stripe_payment_id    VARCHAR(255),
  stripe_client_secret VARCHAR(255),
  processed_at         TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pay_order  ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_pay_status ON payments(status);
DO $$ BEGIN CREATE TRIGGER trg_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at(); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================
-- DOMINIO 5 — INVENTARIO Y STOCK
-- ============================================================
CREATE TABLE IF NOT EXISTS inventory_movements (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id      UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_id        UUID REFERENCES batches(id),
  type            movement_type NOT NULL,
  quantity        INTEGER NOT NULL,
  stock_before    INTEGER NOT NULL,
  stock_after     INTEGER NOT NULL,
  unit_cost       NUMERIC(10,2),
  reference_id    UUID,
  reference_type  VARCHAR(30),
  notes           TEXT,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_im_product ON inventory_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_im_type    ON inventory_movements(type);
CREATE INDEX IF NOT EXISTS idx_im_date    ON inventory_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_im_ref     ON inventory_movements(reference_id);

CREATE TABLE IF NOT EXISTS stock_alerts (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  batch_id    UUID REFERENCES batches(id),
  alert_type  alert_type NOT NULL,
  stock_level INTEGER NOT NULL,
  threshold   INTEGER,
  message     TEXT,
  sent_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES users(id),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_sa_product ON stock_alerts(product_id);
CREATE INDEX IF NOT EXISTS idx_sa_type    ON stock_alerts(alert_type);
CREATE INDEX IF NOT EXISTS idx_sa_active  ON stock_alerts(is_active);

-- ============================================================
-- DOMINIO 6 — AUDITORÍA, REPORTES Y CONFIGURACIÓN
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_log (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  user_name       VARCHAR(100),
  user_role       user_role,
  action          audit_action NOT NULL,
  table_name      VARCHAR(60),
  record_id       UUID,
  old_values      JSONB,
  new_values      JSONB,
  changed_fields  TEXT[],
  ip_address      INET,
  user_agent      TEXT,
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_al_user   ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_al_table  ON audit_log(table_name);
CREATE INDEX IF NOT EXISTS idx_al_record ON audit_log(record_id);
CREATE INDEX IF NOT EXISTS idx_al_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_al_date   ON audit_log(created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(60) NOT NULL,
  title       VARCHAR(200) NOT NULL,
  message     TEXT NOT NULL,
  data        JSONB,
  action_url  VARCHAR(300),
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  read_at     TIMESTAMPTZ,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notif_user    ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notif_unread  ON notifications(is_read) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_notif_expires ON notifications(expires_at);

CREATE TABLE IF NOT EXISTS reports_cache (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_type  VARCHAR(60) NOT NULL,
  period_key   VARCHAR(20) NOT NULL,
  data         JSONB NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at   TIMESTAMPTZ NOT NULL,
  UNIQUE (report_type, period_key)
);
CREATE INDEX IF NOT EXISTS idx_rc_type    ON reports_cache(report_type);
CREATE INDEX IF NOT EXISTS idx_rc_expires ON reports_cache(expires_at);

CREATE TABLE IF NOT EXISTS settings (
  key        VARCHAR(100) PRIMARY KEY,
  value      TEXT NOT NULL,
  type       VARCHAR(20) NOT NULL DEFAULT 'string',
  description TEXT,
  group_name VARCHAR(60) NOT NULL DEFAULT 'general',
  is_public  BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tax_rates (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        VARCHAR(60) UNIQUE NOT NULL,
  rate_pct    NUMERIC(5,2) NOT NULL,
  description TEXT,
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TRIGGER DE AUDITORÍA AUTOMÁTICO
-- ============================================================
CREATE OR REPLACE FUNCTION fn_audit_trigger()
RETURNS TRIGGER AS $$
DECLARE
  v_action   audit_action;
  v_old      JSONB := NULL;
  v_new      JSONB := NULL;
  v_changed  TEXT[];
BEGIN
  IF TG_OP = 'INSERT'      THEN v_action := 'INSERT'; v_new := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE'   THEN v_action := 'UPDATE'; v_old := to_jsonb(OLD); v_new := to_jsonb(NEW);
    SELECT array_agg(k) INTO v_changed FROM jsonb_object_keys(v_new) AS k
    WHERE v_new->k IS DISTINCT FROM v_old->k AND k NOT IN ('updated_at');
    IF v_changed IS NULL OR array_length(v_changed, 1) IS NULL THEN RETURN NEW; END IF;
  ELSIF TG_OP = 'DELETE'   THEN v_action := 'DELETE'; v_old := to_jsonb(OLD);
  END IF;

  INSERT INTO audit_log (action, table_name, record_id, old_values, new_values, changed_fields, description)
  VALUES (v_action, TG_TABLE_NAME,
    COALESCE((v_new->>'id')::UUID, (v_old->>'id')::UUID),
    v_old, v_new, v_changed, TG_TABLE_NAME || ' ' || lower(TG_OP));

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$ DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','orders','purchase_orders','users','suppliers','batches','discount_codes'] LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%I_audit ON %I;
       CREATE TRIGGER trg_%I_audit AFTER INSERT OR UPDATE OR DELETE ON %I
       FOR EACH ROW EXECUTE FUNCTION fn_audit_trigger();', t,t,t,t);
  END LOOP;
END $$;

-- ============================================================
-- TRIGGER: alerta automática de stock mínimo
-- ============================================================
CREATE OR REPLACE FUNCTION fn_check_stock_alert()
RETURNS TRIGGER AS $$
DECLARE v_type alert_type; v_prod RECORD;
BEGIN
  SELECT name, low_stock_threshold, stock_min INTO v_prod FROM products WHERE id = NEW.product_id;
  IF NEW.stock_after = 0 THEN v_type := 'out_of_stock';
  ELSIF NEW.stock_after <= v_prod.stock_min THEN v_type := 'reorder_point';
  ELSIF NEW.stock_after <= v_prod.low_stock_threshold THEN v_type := 'low_stock';
  ELSE
    UPDATE stock_alerts SET is_active = FALSE, resolved_at = NOW()
    WHERE product_id = NEW.product_id AND is_active = TRUE;
    RETURN NEW;
  END IF;

  INSERT INTO stock_alerts (product_id, alert_type, stock_level, threshold, message)
  SELECT NEW.product_id, v_type, NEW.stock_after, v_prod.low_stock_threshold,
    '"' || v_prod.name || '": ' || NEW.stock_after || ' uds — ' || v_type::TEXT
  WHERE NOT EXISTS (
    SELECT 1 FROM stock_alerts WHERE product_id = NEW.product_id AND alert_type = v_type AND is_active = TRUE);

  INSERT INTO notifications (type, title, message, data)
  SELECT v_type::TEXT,
    CASE v_type WHEN 'out_of_stock' THEN 'Producto agotado' ELSE 'Stock bajo' END,
    '"' || v_prod.name || '": ' || NEW.stock_after || ' uds',
    jsonb_build_object('product_id', NEW.product_id, 'stock', NEW.stock_after)
  WHERE NOT EXISTS (
    SELECT 1 FROM notifications WHERE type = v_type::TEXT
      AND data->>'product_id' = NEW.product_id::TEXT AND is_read = FALSE
      AND created_at > NOW() - INTERVAL '1 hour');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_im_stock_alert ON inventory_movements;
CREATE TRIGGER trg_im_stock_alert
  AFTER INSERT ON inventory_movements
  FOR EACH ROW EXECUTE FUNCTION fn_check_stock_alert();

-- ============================================================
-- VISTAS PARA REPORTES
-- ============================================================
CREATE OR REPLACE VIEW v_daily_sales AS
SELECT
  DATE(o.created_at) AS sale_date,
  COUNT(DISTINCT o.id) AS order_count,
  COUNT(DISTINCT o.user_id) AS unique_customers,
  SUM(oi.quantity) AS units_sold,
  SUM(o.subtotal) AS subtotal,
  SUM(o.tax_amount) AS tax_collected,
  SUM(o.total) AS gross_revenue,
  SUM(oi.quantity * (oi.price_at_sale - oi.cost_at_sale)) AS gross_margin
FROM orders o JOIN order_items oi ON oi.order_id = o.id
WHERE o.status NOT IN ('Cancelado','Borrador')
GROUP BY DATE(o.created_at);

CREATE OR REPLACE VIEW v_inventory_status AS
SELECT
  p.id, p.sku, p.name, p.emoji, c.name AS category_name,
  p.stock, p.stock_min, p.low_stock_threshold, p.stock_max,
  p.sale_price, p.cost_price,
  ROUND((p.sale_price - p.cost_price) / NULLIF(p.sale_price,0) * 100, 2) AS margin_pct,
  p.sale_price * p.stock AS stock_value_sale,
  p.cost_price * p.stock AS stock_value_cost,
  CASE
    WHEN p.stock = 0                      THEN 'out_of_stock'
    WHEN p.stock <= p.stock_min           THEN 'reorder'
    WHEN p.stock <= p.low_stock_threshold THEN 'low'
    ELSE 'ok'
  END AS stock_status,
  COUNT(b.id) AS active_batches,
  MIN(b.expiry_date) AS nearest_expiry
FROM products p
LEFT JOIN categories c ON c.id = p.category_id
LEFT JOIN batches b ON b.product_id = p.id AND b.is_active = TRUE AND b.quantity > 0
WHERE p.is_active = TRUE
GROUP BY p.id, p.sku, p.name, p.emoji, c.name,
         p.stock, p.stock_min, p.low_stock_threshold, p.stock_max, p.sale_price, p.cost_price;

CREATE OR REPLACE VIEW v_top_products_30d AS
SELECT
  p.id, p.sku, p.name, p.emoji, c.name AS category,
  SUM(oi.quantity) AS units_sold,
  SUM(oi.subtotal) AS revenue,
  SUM(oi.quantity * (oi.price_at_sale - oi.cost_at_sale)) AS margin,
  COUNT(DISTINCT oi.order_id) AS order_count
FROM order_items oi
JOIN products p ON p.id = oi.product_id
LEFT JOIN categories c ON c.id = p.category_id
JOIN orders o ON o.id = oi.order_id
WHERE o.status NOT IN ('Cancelado','Borrador')
  AND o.created_at >= NOW() - INTERVAL '30 days'
GROUP BY p.id, p.sku, p.name, p.emoji, c.name
ORDER BY units_sold DESC;

CREATE OR REPLACE VIEW v_supplier_payables AS
SELECT
  s.id AS supplier_id, s.name AS supplier_name,
  COUNT(po.id) AS total_orders,
  COALESCE(SUM(po.total), 0) AS total_purchased,
  COALESCE(SUM(CASE WHEN po.payment_status = 'pending' THEN po.total ELSE 0 END), 0) AS pending_amount,
  MAX(po.created_at) AS last_order_date
FROM suppliers s
LEFT JOIN purchase_orders po ON po.supplier_id = s.id AND po.status = 'Recibida'
GROUP BY s.id, s.name;

-- ============================================================
-- DATOS INICIALES
-- ============================================================
INSERT INTO tax_rates (name, rate_pct, description, is_default) VALUES
  ('ITBIS 18%',  18.00, 'Impuesto sobre Transferencias de Bienes y Servicios', TRUE),
  ('ITBIS 16%',  16.00, 'Tasa reducida para ciertos alimentos', FALSE),
  ('Exento',      0.00, 'Medicamentos y artículos exentos', FALSE)
ON CONFLICT DO NOTHING;

INSERT INTO shipping_zones (name, provinces, cost, free_from, estimated_days) VALUES
  ('Santo Domingo',      ARRAY['Santo Domingo','Distrito Nacional'], 150, 1500, 1),
  ('Gran Santo Domingo', ARRAY['Santo Domingo Norte','Santo Domingo Este','Santo Domingo Oeste'], 200, 2000, 1),
  ('Interior',           ARRAY['Santiago','La Vega','Puerto Plata'], 350, 3000, 2),
  ('Este',               ARRAY['La Altagracia','El Seibo'], 400, 3500, 2),
  ('Sur',                ARRAY['San Pedro de Macorís','Azua','Barahona'], 450, 4000, 3)
ON CONFLICT DO NOTHING;

INSERT INTO settings (key, value, type, description, group_name, is_public) VALUES
  ('pharmacy_name',     'TuFarmacia Pro',       'string',  'Nombre de la farmacia',            'general',  TRUE),
  ('pharmacy_rnc',      '101-12345-6',           'string',  'RNC',                              'general',  FALSE),
  ('pharmacy_phone',    '(809) 555-0100',        'string',  'Teléfono principal',               'general',  TRUE),
  ('pharmacy_email',    'hola@tufarmacia.com',   'string',  'Email de contacto',                'general',  TRUE),
  ('pharmacy_address',  'Santo Domingo, RD',     'string',  'Dirección física',                 'general',  TRUE),
  ('default_tax_rate',  '18.00',                 'number',  'Tasa ITBIS por defecto (%)',       'finance',  FALSE),
  ('currency_symbol',   'RD$',                   'string',  'Símbolo de moneda',                'finance',  TRUE),
  ('currency_code',     'DOP',                   'string',  'Código ISO de moneda',             'finance',  TRUE),
  ('low_stock_default', '15',                    'number',  'Umbral de stock bajo por defecto', 'inventory',FALSE),
  ('expiry_alert_days', '30',                    'number',  'Días antes de vencimiento',        'inventory',FALSE),
  ('invoice_footer',    'Gracias por su compra', 'string',  'Pie de factura',                   'billing',  FALSE),
  ('ncf_serie',         'B01',                   'string',  'Serie NCF',                        'billing',  FALSE),
  ('ncf_current',       '00000001',              'string',  'Número NCF actual',                'billing',  FALSE)
ON CONFLICT (key) DO NOTHING;

INSERT INTO categories (name, slug, emoji, sort_order) VALUES
  ('Analgésicos',       'analgesicos',       'Rx',    1),
  ('Antiinflamatorios', 'antiinflamatorios', 'AINE',  2),
  ('Antibióticos',      'antibioticos',      'Abx',   3),
  ('Respiratorio',      'respiratorio',      'Resp',  4),
  ('Vitaminas',         'vitaminas',         'Vit',   5),
  ('Dermatología',      'dermatologia',      'Derm',  6),
  ('Gastrointestinal',  'gastrointestinal',  'GI',    7),
  ('Cardiovascular',    'cardiovascular',    'Card',  8),
  ('Endocrinología',    'endocrinologia',    'Endo',  9),
  ('Pediatría',         'pediatria',         'Ped',  10),
  ('Oftalmología',      'oftalmologia',      'Oft',  11),
  ('Inyectables',       'inyectables',       'IV',   12)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================
-- ÍNDICES DE PERFORMANCE ADICIONALES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_prod_cat_active   ON products(category_id, is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_orders_date_status ON orders(created_at, status) WHERE status NOT IN ('Cancelado','Borrador');
CREATE INDEX IF NOT EXISTS idx_sa_active_partial  ON stock_alerts(product_id, alert_type) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_notif_user_unread  ON notifications(user_id, created_at DESC) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_batch_expiry_active ON batches(expiry_date, product_id) WHERE is_active = TRUE AND quantity > 0;

-- ============================================================
-- SEGURIDAD SUPABASE / POSTGRESQL (RLS + PRINCIPIO DE MENOR PRIVILEGIO)
-- Bloquea cualquier lectura/escritura directa vía PostgREST (anon/authenticated)
-- mientras la API Express (rol postgres) mantiene acceso controlado con JWT.
-- ============================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users','refresh_tokens','categories','products','product_images','batches',
    'discount_codes','suppliers','purchase_orders','purchase_items','shipping_zones',
    'orders','order_items','payments','inventory_movements','stock_alerts',
    'audit_log','notifications','reports_cache','settings','tax_rates'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON SCHEMA public FROM anon;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM authenticated;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
  END IF;
END $$;

-- ============================================================
-- FIN — TuFarmacia Pro v3 Schema
-- ============================================================
