-- AgriMart Phase 4: Direct Farmer Marketplace

CREATE TABLE IF NOT EXISTS public.farm_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farmer_id UUID NOT NULL REFERENCES public.farmer_profiles(id) ON DELETE RESTRICT,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  crop TEXT NOT NULL CHECK (char_length(trim(crop)) BETWEEN 2 AND 120),
  available_qty NUMERIC(12, 3) NOT NULL CHECK (available_qty >= 0),
  reserved_qty NUMERIC(12, 3) NOT NULL DEFAULT 0 CHECK (reserved_qty >= 0),
  unit TEXT NOT NULL CHECK (unit IN ('kg', 'bag')),
  price_paise BIGINT NOT NULL CHECK (price_paise > 0),
  bag_weight_kg NUMERIC(8, 2) CHECK (unit <> 'bag' OR (bag_weight_kg IS NOT NULL AND bag_weight_kg > 0)),
  harvest_date DATE NOT NULL CHECK (harvest_date <= CURRENT_DATE),
  quality_note TEXT DEFAULT '',
  certification_document_id UUID REFERENCES public.verification_documents(id) ON DELETE SET NULL,
  delivery_options JSONB NOT NULL DEFAULT '["farmer_delivery", "pickup"]'::jsonb,
  cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_farm_products_updated_at
  BEFORE UPDATE ON public.farm_products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS farm_product_id UUID REFERENCES public.farm_products(id) ON DELETE SET NULL;

INSERT INTO public.categories (name, module, is_regulated) VALUES
  ('Grains & Pulses', 'farm', FALSE),
  ('Fresh Vegetables & Fruits', 'farm', FALSE),
  ('Spices & Oilseeds', 'farm', FALSE)
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_certification_valid(p_doc_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN p_doc_id IS NULL THEN FALSE ELSE EXISTS (
    SELECT 1 FROM public.verification_documents vd
    WHERE vd.id = p_doc_id
      AND vd.status = 'approved'
      AND (vd.expires_on IS NULL OR vd.expires_on >= CURRENT_DATE)
  ) END;
$$;

ALTER TABLE public.farm_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "farm_products_select_public_or_owner" ON public.farm_products
  FOR SELECT USING (
    (is_active = TRUE AND EXISTS (
      SELECT 1 FROM public.farmer_profiles fp
      WHERE fp.id = farmer_id AND fp.verification_status = 'approved'
    ))
    OR EXISTS (SELECT 1 FROM public.farmer_profiles fp WHERE fp.id = farmer_id AND fp.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "farm_products_manage_own_farmer" ON public.farm_products
  FOR ALL USING (
    public.has_role(auth.uid(), 'farmer')
    AND EXISTS (
      SELECT 1 FROM public.farmer_profiles fp
      WHERE fp.id = farmer_id AND fp.user_id = auth.uid() AND fp.verification_status = 'approved'
    )
  );

-- Atomic Farm Direct Order Placement
CREATE OR REPLACE FUNCTION public.create_farm_order(
  p_farm_product_id UUID,
  p_quantity NUMERIC,
  p_address_id UUID,
  p_payment_method TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_fp public.farm_products%ROWTYPE;
  v_farmer_user_id UUID;
  v_addr JSONB;
  v_total_paise BIGINT;
  v_order_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Session expired. Please sign in.' USING ERRCODE = '42501';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero.' USING ERRCODE = '22023';
  END IF;
  IF p_payment_method NOT IN ('ONLINE', 'COD') THEN
    RAISE EXCEPTION 'Invalid payment method.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_fp FROM public.farm_products WHERE id = p_farm_product_id FOR UPDATE;
  IF v_fp.id IS NULL OR NOT v_fp.is_active THEN
    RAISE EXCEPTION 'Farm produce listing is not available.' USING ERRCODE = 'P0001';
  END IF;

  SELECT user_id INTO v_farmer_user_id FROM public.farmer_profiles
  WHERE id = v_fp.farmer_id AND verification_status = 'approved';
  IF v_farmer_user_id IS NULL THEN
    RAISE EXCEPTION 'Farmer is not verified.' USING ERRCODE = 'P0001';
  END IF;
  IF v_farmer_user_id = v_user_id THEN
    RAISE EXCEPTION 'You cannot order your own farm produce.' USING ERRCODE = 'P0001';
  END IF;
  IF p_payment_method = 'COD' AND NOT v_fp.cod_enabled THEN
    RAISE EXCEPTION 'Cash on Delivery is not enabled for this listing.' USING ERRCODE = 'P0001';
  END IF;
  IF v_fp.available_qty < p_quantity THEN
    RAISE EXCEPTION 'Only % % available.', v_fp.available_qty, v_fp.unit USING ERRCODE = 'P0001';
  END IF;

  SELECT to_jsonb(a) INTO v_addr FROM public.addresses a WHERE a.id = p_address_id AND a.user_id = v_user_id;
  IF v_addr IS NULL THEN
    RAISE EXCEPTION 'Delivery address not found.' USING ERRCODE = '22023';
  END IF;

  v_total_paise := ROUND(v_fp.price_paise * p_quantity)::BIGINT;

  INSERT INTO public.orders (
    order_number, customer_id, provider_id, type, status, payment_method, total_paise, address_snapshot, expires_at
  ) VALUES (
    'FRM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    v_user_id, v_farmer_user_id, 'FARM_DIRECT', 'AWAITING_CONFIRMATION', p_payment_method, v_total_paise, v_addr, NOW() + INTERVAL '24 hours'
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (order_id, farm_product_id, title_snapshot, unit_snapshot, unit_price_paise, quantity, line_total_paise)
  VALUES (v_order_id, v_fp.id, v_fp.crop, v_fp.unit, v_fp.price_paise, p_quantity, v_total_paise);

  INSERT INTO public.delivery_details (order_id, method) VALUES (v_order_id, 'FARMER_MANAGED');

  UPDATE public.farm_products
  SET available_qty = available_qty - p_quantity,
      reserved_qty = reserved_qty + p_quantity
  WHERE id = v_fp.id;

  RETURN v_order_id;
END;
$$;

-- Farmer Confirm or Reject Order
CREATE OR REPLACE FUNCTION public.decide_farm_order(
  p_order_id UUID,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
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
  IF v_order.id IS NULL OR v_order.type <> 'FARM_DIRECT' THEN
    RAISE EXCEPTION 'Farm order not found.' USING ERRCODE = 'P0001';
  END IF;
  IF v_order.provider_id <> auth.uid() THEN
    RAISE EXCEPTION 'Not permitted.' USING ERRCODE = '42501';
  END IF;
  IF v_order.status <> 'AWAITING_CONFIRMATION' THEN
    RAISE EXCEPTION 'Order already decided.' USING ERRCODE = 'P0001';
  END IF;

  IF p_decision = 'APPROVE' THEN
    UPDATE public.orders
    SET status = CASE WHEN v_order.payment_method = 'COD' THEN 'CONFIRMED' ELSE 'AWAITING_PAYMENT' END,
        expires_at = CASE WHEN v_order.payment_method = 'ONLINE' THEN NOW() + INTERVAL '30 minutes' ELSE NULL END
    WHERE id = p_order_id;
  ELSIF p_decision = 'REJECT' THEN
    IF p_reason IS NULL OR char_length(trim(p_reason)) < 10 THEN
      RAISE EXCEPTION 'Rejection reason must be at least 10 characters.' USING ERRCODE = '22023';
    END IF;
    UPDATE public.orders SET status = 'REJECTED', rejection_reason = trim(p_reason) WHERE id = p_order_id;
    FOR v_item IN SELECT farm_product_id, quantity FROM public.order_items WHERE order_id = p_order_id AND farm_product_id IS NOT NULL LOOP
      UPDATE public.farm_products
      SET available_qty = available_qty + v_item.quantity,
          reserved_qty = GREATEST(0, reserved_qty - v_item.quantity)
      WHERE id = v_item.farm_product_id;
    END LOOP;
  ELSE
    RAISE EXCEPTION 'Invalid decision.' USING ERRCODE = '22023';
  END IF;
END;
$$;

-- Provider Fulfilment Status Progression
CREATE OR REPLACE FUNCTION public.advance_order_status(
  p_order_id UUID,
  p_next_status TEXT,
  p_tracking_ref TEXT DEFAULT NULL,
  p_failure_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'P0001';
  END IF;
  IF v_order.provider_id <> auth.uid() AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not permitted.' USING ERRCODE = '42501';
  END IF;
  IF p_next_status NOT IN ('PACKED', 'DISPATCHED', 'DELIVERED', 'DELIVERY_FAILED', 'COMPLETED') THEN
    RAISE EXCEPTION 'Invalid status transition.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.orders SET status = p_next_status WHERE id = p_order_id;
  UPDATE public.delivery_details
  SET tracking_reference = COALESCE(p_tracking_ref, tracking_reference),
      dispatched_at = CASE WHEN p_next_status = 'DISPATCHED' THEN NOW() ELSE dispatched_at END,
      delivered_at = CASE WHEN p_next_status = 'DELIVERED' THEN NOW() ELSE delivered_at END,
      failure_reason = COALESCE(p_failure_reason, failure_reason)
  WHERE order_id = p_order_id;
END;
$$;
