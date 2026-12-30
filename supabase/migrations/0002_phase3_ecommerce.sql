-- AgriMart Phase 3: Agricultural E-Commerce (Catalog, Inventory, Cart, Wishlist, Checkout, Orders)

-- 1. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 80),
  module TEXT NOT NULL CHECK (module IN ('supply', 'rental', 'farm')),
  is_regulated BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (parent_id, name, module)
);

INSERT INTO public.categories (name, module, is_regulated) VALUES
  ('Seeds & Planting Material', 'supply', FALSE),
  ('Fertilizers & Soil Nutrients', 'supply', FALSE),
  ('Crop Protection & Pesticides', 'supply', TRUE),
  ('Tools & Irrigation', 'supply', FALSE),
  ('Soil Testing Services', 'supply', FALSE)
ON CONFLICT DO NOTHING;

-- 2. Supply Products & Inventory
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  unit TEXT NOT NULL CHECK (char_length(trim(unit)) BETWEEN 1 AND 40),
  price_paise BIGINT NOT NULL CHECK (price_paise > 0),
  cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.inventory (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  available_qty INTEGER NOT NULL DEFAULT 0 CHECK (available_qty >= 0),
  reserved_qty INTEGER NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Carts & Wishlist
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  added_price_paise BIGINT NOT NULL CHECK (added_price_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cart_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- 4. Checkout Groups, Orders, Order Items & Delivery Details
CREATE TABLE IF NOT EXISTS public.checkout_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  total_paise BIGINT NOT NULL CHECK (total_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  checkout_group_id UUID REFERENCES public.checkout_groups(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  provider_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('SUPPLY', 'FARM_DIRECT')),
  status TEXT NOT NULL CHECK (status IN (
    'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT', 'PAID', 'CONFIRMED',
    'PACKED', 'DISPATCHED', 'DELIVERED', 'COMPLETED',
    'REJECTED', 'EXPIRED', 'CANCELLED', 'DELIVERY_FAILED', 'DISPUTED'
  )),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('ONLINE', 'COD')),
  total_paise BIGINT NOT NULL CHECK (total_paise > 0),
  address_snapshot JSONB NOT NULL,
  rejection_reason TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  title_snapshot TEXT NOT NULL,
  unit_snapshot TEXT NOT NULL,
  unit_price_paise BIGINT NOT NULL CHECK (unit_price_paise > 0),
  quantity NUMERIC(12, 3) NOT NULL CHECK (quantity > 0),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise > 0)
);

CREATE TABLE IF NOT EXISTS public.delivery_details (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'STANDARD',
  partner TEXT,
  tracking_reference TEXT,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  failure_reason TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Product Images (Phase 3 supports supply products; Phase 4 adds farm_product_id)
CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkout_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_details ENABLE ROW LEVEL SECURITY;

CREATE POLICY "categories_select_all" ON public.categories FOR SELECT USING (is_active = TRUE);

-- Helper: check if seller is approved and (if category is regulated) holds an unexpired approved licence
CREATE OR REPLACE FUNCTION public.is_product_publishable(p_seller_id UUID, p_category_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.seller_profiles sp
    JOIN public.categories c ON c.id = p_category_id
    WHERE sp.id = p_seller_id
      AND sp.verification_status = 'approved'
      AND (
        c.is_regulated = FALSE
        OR EXISTS (
          SELECT 1
          FROM public.verification_documents vd
          WHERE vd.user_id = sp.user_id
            AND vd.provider_type = 'seller'
            AND vd.doc_type = 'licence'
            AND vd.status = 'approved'
            AND (vd.expires_on IS NULL OR vd.expires_on >= CURRENT_DATE)
        )
      )
  );
$$;

CREATE POLICY "products_select_public_or_owner" ON public.products
  FOR SELECT USING (
    (is_active = TRUE AND public.is_product_publishable(seller_id, category_id))
    OR EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = seller_id AND sp.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "products_insert_approved_seller" ON public.products
  FOR INSERT WITH CHECK (
    public.has_role(auth.uid(), 'seller')
    AND EXISTS (
      SELECT 1 FROM public.seller_profiles sp
      WHERE sp.id = seller_id AND sp.user_id = auth.uid() AND sp.verification_status = 'approved'
    )
  );

CREATE POLICY "products_update_own_seller" ON public.products
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.seller_profiles sp WHERE sp.id = seller_id AND sp.user_id = auth.uid())
  );

CREATE POLICY "inventory_select_all" ON public.inventory FOR SELECT USING (TRUE);
CREATE POLICY "inventory_manage_own_seller" ON public.inventory
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.products p
      JOIN public.seller_profiles sp ON sp.id = p.seller_id
      WHERE p.id = product_id AND sp.user_id = auth.uid()
    )
  );

CREATE POLICY "product_images_select_all" ON public.product_images FOR SELECT USING (TRUE);

CREATE POLICY "carts_own" ON public.carts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cart_items_own" ON public.cart_items
  FOR ALL USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));

CREATE POLICY "wishlist_own" ON public.wishlist_items
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "checkout_groups_own" ON public.checkout_groups
  FOR SELECT USING (auth.uid() = customer_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "orders_select_parties" ON public.orders
  FOR SELECT USING (auth.uid() = customer_id OR auth.uid() = provider_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "order_items_select_parties" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR o.provider_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
    )
  );

CREATE POLICY "delivery_details_select_parties" ON public.delivery_details
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND (o.customer_id = auth.uid() OR o.provider_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
    )
  );

-- ============================================================================
-- ATOMIC CHECKOUT & ORDER LIFECYCLE RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.create_supply_checkout(
  p_address_id UUID,
  p_payment_method TEXT,
  p_expected_total_paise BIGINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cart_id UUID;
  v_addr JSONB;
  v_group_id UUID;
  v_grand_total BIGINT := 0;
  v_seller RECORD;
  v_item RECORD;
  v_order_id UUID;
  v_order_total BIGINT;
  v_order_ids UUID[] := ARRAY[]::UUID[];
  v_initial_status TEXT;
  v_expires_at TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Session expired. Please sign in.' USING ERRCODE = '42501';
  END IF;

  IF p_payment_method NOT IN ('ONLINE', 'COD') THEN
    RAISE EXCEPTION 'Invalid payment method.' USING ERRCODE = '22023';
  END IF;

  SELECT to_jsonb(a) INTO v_addr
  FROM public.addresses a
  WHERE a.id = p_address_id AND a.user_id = v_user_id;

  IF v_addr IS NULL THEN
    RAISE EXCEPTION 'Selected delivery address not found.' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_cart_id FROM public.carts WHERE user_id = v_user_id;
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Your cart is empty.' USING ERRCODE = '22023';
  END IF;

  -- Lock inventory rows in deterministic order and verify stock & publishability
  FOR v_item IN
    SELECT ci.product_id, ci.quantity, p.price_paise, p.title, p.unit, p.cod_enabled,
           p.is_active, p.seller_id, p.category_id, inv.available_qty
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    JOIN public.inventory inv ON inv.product_id = p.id
    WHERE ci.cart_id = v_cart_id
    ORDER BY p.id
    FOR UPDATE OF inv
  LOOP
    IF NOT v_item.is_active OR NOT public.is_product_publishable(v_item.seller_id, v_item.category_id) THEN
      RAISE EXCEPTION 'Item "%" is no longer available.', v_item.title USING ERRCODE = 'P0001';
    END IF;
    IF v_item.available_qty < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for "%".', v_item.title USING ERRCODE = 'P0001';
    END IF;
    IF p_payment_method = 'COD' AND NOT v_item.cod_enabled THEN
      RAISE EXCEPTION 'Cash on Delivery is not available for "%".', v_item.title USING ERRCODE = 'P0001';
    END IF;
    v_grand_total := v_grand_total + (v_item.price_paise * v_item.quantity);
  END LOOP;

  IF v_grand_total = 0 THEN
    RAISE EXCEPTION 'Your cart is empty.' USING ERRCODE = '22023';
  END IF;

  IF p_expected_total_paise IS NOT NULL AND p_expected_total_paise <> v_grand_total THEN
    RAISE EXCEPTION 'PRICE_OR_STOCK_CHANGED:%', v_grand_total USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.checkout_groups (customer_id, total_paise)
  VALUES (v_user_id, v_grand_total)
  RETURNING id INTO v_group_id;

  v_initial_status := CASE WHEN p_payment_method = 'COD' THEN 'CONFIRMED' ELSE 'AWAITING_PAYMENT' END;
  v_expires_at := CASE WHEN p_payment_method = 'ONLINE' THEN NOW() + INTERVAL '30 minutes' ELSE NULL END;

  -- Create one sub-order per seller
  FOR v_seller IN
    SELECT DISTINCT sp.id AS seller_profile_id, sp.user_id AS provider_user_id
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    JOIN public.seller_profiles sp ON sp.id = p.seller_id
    WHERE ci.cart_id = v_cart_id
  LOOP
    SELECT COALESCE(SUM(p.price_paise * ci.quantity), 0) INTO v_order_total
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE ci.cart_id = v_cart_id AND p.seller_id = v_seller.seller_profile_id;

    INSERT INTO public.orders (
      order_number, checkout_group_id, customer_id, provider_id,
      type, status, payment_method, total_paise, address_snapshot, expires_at
    ) VALUES (
      'ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
      v_group_id, v_user_id, v_seller.provider_user_id,
      'SUPPLY', v_initial_status, p_payment_method, v_order_total, v_addr, v_expires_at
    ) RETURNING id INTO v_order_id;

    v_order_ids := array_append(v_order_ids, v_order_id);

    INSERT INTO public.order_items (order_id, product_id, title_snapshot, unit_snapshot, unit_price_paise, quantity, line_total_paise)
    SELECT v_order_id, p.id, p.title, p.unit, p.price_paise, ci.quantity, (p.price_paise * ci.quantity)
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE ci.cart_id = v_cart_id AND p.seller_id = v_seller.seller_profile_id;

    INSERT INTO public.delivery_details (order_id) VALUES (v_order_id);

    -- Deduct available_qty and increment reserved_qty
    UPDATE public.inventory inv
    SET available_qty = inv.available_qty - ci.quantity,
        reserved_qty = inv.reserved_qty + ci.quantity
    FROM public.cart_items ci
    JOIN public.products p ON p.id = ci.product_id
    WHERE inv.product_id = ci.product_id
      AND ci.cart_id = v_cart_id
      AND p.seller_id = v_seller.seller_profile_id;
  END LOOP;

  DELETE FROM public.cart_items WHERE cart_id = v_cart_id;

  RETURN jsonb_build_object(
    'checkout_group_id', v_group_id,
    'order_ids', v_order_ids,
    'total_paise', v_grand_total,
    'status', v_initial_status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'P0001';
  END IF;
  IF auth.uid() NOT IN (v_order.customer_id, v_order.provider_id) AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not permitted.' USING ERRCODE = '42501';
  END IF;
  IF v_order.status IN ('DISPATCHED', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED') THEN
    RAISE EXCEPTION 'Order cannot be cancelled at stage %.', v_order.status USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.orders SET status = 'CANCELLED' WHERE id = p_order_id;

  FOR v_item IN SELECT product_id, quantity FROM public.order_items WHERE order_id = p_order_id AND product_id IS NOT NULL LOOP
    UPDATE public.inventory
    SET available_qty = available_qty + v_item.quantity::INTEGER,
        reserved_qty = GREATEST(0, reserved_qty - v_item.quantity::INTEGER)
    WHERE product_id = v_item.product_id;
  END LOOP;
END;
$$;
