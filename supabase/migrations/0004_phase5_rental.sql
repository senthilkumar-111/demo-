-- AgriMart Phase 5: Equipment Rental (Listings, GiST Overlap Prevention, Server Quotes, Bookings)

INSERT INTO public.categories (name, module, is_regulated) VALUES
  ('Tractors', 'rental', FALSE),
  ('Harvesters & Threshers', 'rental', FALSE),
  ('Sprayers & Drones', 'rental', FALSE),
  ('Tillers & Ploughs', 'rental', FALSE)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.equipment_owners(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 3 AND 120),
  description TEXT NOT NULL DEFAULT '',
  address_id UUID REFERENCES public.addresses(id) ON DELETE SET NULL,
  hourly_paise BIGINT CHECK (hourly_paise IS NULL OR hourly_paise > 0),
  daily_paise BIGINT CHECK (daily_paise IS NULL OR daily_paise > 0),
  weekly_paise BIGINT CHECK (weekly_paise IS NULL OR weekly_paise > 0),
  deposit_paise BIGINT NOT NULL DEFAULT 0 CHECK (deposit_paise >= 0),
  transport_charge_paise BIGINT NOT NULL DEFAULT 0 CHECK (transport_charge_paise >= 0),
  operator_available BOOLEAN NOT NULL DEFAULT FALSE,
  operator_daily_paise BIGINT NOT NULL DEFAULT 0 CHECK (operator_daily_paise >= 0),
  fuel_terms TEXT NOT NULL DEFAULT 'Renter pays fuel',
  cancellation_terms TEXT NOT NULL DEFAULT 'Free cancellation up to 24 hours before start',
  damage_terms TEXT NOT NULL DEFAULT 'Renter responsible for damage during IN_USE; recorded with photos at handover & return',
  buffer_minutes INTEGER NOT NULL DEFAULT 60 CHECK (buffer_minutes >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (hourly_paise IS NOT NULL OR daily_paise IS NOT NULL OR weekly_paise IS NOT NULL)
);

CREATE TRIGGER trg_equipment_updated_at
  BEFORE UPDATE ON public.equipment
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.equipment_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.equipment_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  period TSTZRANGE NOT NULL CHECK (upper(period) > lower(period)),
  type TEXT NOT NULL CHECK (type IN ('blackout', 'held')),
  booking_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  EXCLUDE USING gist (equipment_id WITH =, period WITH &&) WHERE (type = 'held')
);

CREATE TABLE IF NOT EXISTS public.rental_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  equipment_id UUID NOT NULL REFERENCES public.equipment(id) ON DELETE RESTRICT,
  period TSTZRANGE NOT NULL CHECK (upper(period) > lower(period)),
  quote_snapshot JSONB NOT NULL,
  terms_snapshot JSONB NOT NULL,
  total_paise BIGINT NOT NULL CHECK (total_paise > 0),
  status TEXT NOT NULL CHECK (status IN (
    'REQUESTED', 'APPROVED_AWAITING_PAYMENT', 'CONFIRMED',
    'IN_USE', 'RETURNED', 'COMPLETED',
    'REJECTED', 'EXPIRED', 'CANCELLED', 'DISPUTED'
  )),
  handover_notes TEXT,
  return_notes TEXT,
  rejection_reason TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_rental_bookings_updated_at
  BEFORE UPDATE ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "equipment_select_public_or_owner" ON public.equipment
  FOR SELECT USING (
    (is_active = TRUE AND EXISTS (
      SELECT 1 FROM public.equipment_owners eo WHERE eo.id = owner_id AND eo.verification_status = 'approved'
    ))
    OR EXISTS (SELECT 1 FROM public.equipment_owners eo WHERE eo.id = owner_id AND eo.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "equipment_manage_own_owner" ON public.equipment
  FOR ALL USING (
    public.has_role(auth.uid(), 'owner')
    AND EXISTS (
      SELECT 1 FROM public.equipment_owners eo
      WHERE eo.id = owner_id AND eo.user_id = auth.uid() AND eo.verification_status = 'approved'
    )
  );

CREATE POLICY "equipment_images_select_all" ON public.equipment_images FOR SELECT USING (TRUE);
CREATE POLICY "equipment_availability_select_all" ON public.equipment_availability FOR SELECT USING (TRUE);
CREATE POLICY "equipment_availability_owner_blackout" ON public.equipment_availability
  FOR INSERT WITH CHECK (
    type = 'blackout'
    AND EXISTS (
      SELECT 1 FROM public.equipment e
      JOIN public.equipment_owners eo ON eo.id = e.owner_id
      WHERE e.id = equipment_id AND eo.user_id = auth.uid()
    )
  );

CREATE POLICY "rental_bookings_select_parties" ON public.rental_bookings
  FOR SELECT USING (
    auth.uid() = customer_id
    OR EXISTS (
      SELECT 1 FROM public.equipment e
      JOIN public.equipment_owners eo ON eo.id = e.owner_id
      WHERE e.id = equipment_id AND eo.user_id = auth.uid()
    )
    OR public.has_role(auth.uid(), 'admin')
  );

-- Server-Authoritative Rental Quote (BR-05: started hours, cheapest mix of hourly/daily/weekly)
CREATE OR REPLACE FUNCTION public.quote_rental(
  p_equipment_id UUID,
  p_start TIMESTAMPTZ,
  p_end TIMESTAMPTZ,
  p_with_operator BOOLEAN DEFAULT FALSE,
  p_with_transport BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eq public.equipment%ROWTYPE;
  v_hours INTEGER;
  v_days INTEGER;
  v_weeks INTEGER;
  v_rem_hours INTEGER;
  v_rental_paise BIGINT := 0;
  v_operator_paise BIGINT := 0;
  v_transport_paise BIGINT := 0;
  v_total_paise BIGINT := 0;
  v_conflict BOOLEAN;
BEGIN
  IF p_start <= NOW() THEN
    RAISE EXCEPTION 'Rental must start in the future.' USING ERRCODE = '22023';
  END IF;
  IF p_end <= p_start OR p_end > p_start + INTERVAL '90 days' THEN
    RAISE EXCEPTION 'Rental period must end after start and be at most 90 days.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_eq FROM public.equipment WHERE id = p_equipment_id AND is_active = TRUE;
  IF v_eq.id IS NULL THEN
    RAISE EXCEPTION 'Equipment not found.' USING ERRCODE = 'P0001';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.equipment_availability ea
    WHERE ea.equipment_id = p_equipment_id
      AND ea.period && tstzrange(p_start, p_end, '[)')
  ) INTO v_conflict;

  IF v_conflict THEN
    RAISE EXCEPTION 'DATES_UNAVAILABLE' USING ERRCODE = 'P0003';
  END IF;

  v_hours := CEIL(EXTRACT(EPOCH FROM (p_end - p_start)) / 3600.0)::INTEGER;
  v_rem_hours := v_hours;

  IF v_eq.weekly_paise IS NOT NULL AND v_rem_hours >= 168 THEN
    v_weeks := v_rem_hours / 168;
    v_rental_paise := v_rental_paise + (v_weeks * v_eq.weekly_paise);
    v_rem_hours := v_rem_hours % 168;
  END IF;

  IF v_eq.daily_paise IS NOT NULL AND v_rem_hours >= 24 THEN
    v_days := v_rem_hours / 24;
    v_rental_paise := v_rental_paise + (v_days * v_eq.daily_paise);
    v_rem_hours := v_rem_hours % 24;
  END IF;

  IF v_rem_hours > 0 THEN
    IF v_eq.hourly_paise IS NOT NULL THEN
      v_rental_paise := v_rental_paise + LEAST(v_rem_hours * v_eq.hourly_paise, COALESCE(v_eq.daily_paise, v_rem_hours * v_eq.hourly_paise));
    ELSIF v_eq.daily_paise IS NOT NULL THEN
      v_rental_paise := v_rental_paise + v_eq.daily_paise;
    ELSE
      v_rental_paise := v_rental_paise + v_eq.weekly_paise;
    END IF;
  END IF;

  IF p_with_operator AND v_eq.operator_available THEN
    v_operator_paise := CEIL(v_hours / 24.0)::INTEGER * v_eq.operator_daily_paise;
  END IF;
  IF p_with_transport THEN
    v_transport_paise := v_eq.transport_charge_paise;
  END IF;

  v_total_paise := v_rental_paise + v_operator_paise + v_transport_paise + v_eq.deposit_paise;

  RETURN jsonb_build_object(
    'billed_hours', v_hours,
    'rental_paise', v_rental_paise,
    'operator_paise', v_operator_paise,
    'transport_paise', v_transport_paise,
    'deposit_paise', v_eq.deposit_paise,
    'total_paise', v_total_paise,
    'fuel_terms', v_eq.fuel_terms,
    'cancellation_terms', v_eq.cancellation_terms,
    'damage_terms', v_eq.damage_terms
  );
END;
$$;

-- Request Rental Booking
CREATE OR REPLACE FUNCTION public.request_rental_booking(
  p_equipment_id UUID,
  p_start TIMESTAMPTZ,
  p_end TIMESTAMPTZ,
  p_with_operator BOOLEAN DEFAULT FALSE,
  p_with_transport BOOLEAN DEFAULT FALSE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_owner_user_id UUID;
  v_quote JSONB;
  v_booking_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Session expired.' USING ERRCODE = '42501';
  END IF;

  SELECT eo.user_id INTO v_owner_user_id
  FROM public.equipment e
  JOIN public.equipment_owners eo ON eo.id = e.owner_id
  WHERE e.id = p_equipment_id AND eo.verification_status = 'approved';

  IF v_owner_user_id IS NULL THEN
    RAISE EXCEPTION 'Equipment not available.' USING ERRCODE = 'P0001';
  END IF;
  IF v_owner_user_id = v_user_id THEN
    RAISE EXCEPTION 'Owners cannot book their own equipment.' USING ERRCODE = 'P0001';
  END IF;

  v_quote := public.quote_rental(p_equipment_id, p_start, p_end, p_with_operator, p_with_transport);

  INSERT INTO public.rental_bookings (
    booking_number, customer_id, equipment_id, period, quote_snapshot, terms_snapshot, total_paise, status, expires_at
  ) VALUES (
    'RNT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    v_user_id,
    p_equipment_id,
    tstzrange(p_start, p_end, '[)'),
    v_quote,
    jsonb_build_object(
      'fuel_terms', v_quote->>'fuel_terms',
      'cancellation_terms', v_quote->>'cancellation_terms',
      'damage_terms', v_quote->>'damage_terms'
    ),
    (v_quote->>'total_paise')::BIGINT,
    'REQUESTED',
    NOW() + INTERVAL '24 hours'
  ) RETURNING id INTO v_booking_id;

  RETURN v_booking_id;
END;
$$;

-- Owner Approves or Rejects Booking (atomic GiST hold + auto-reject overlaps)
CREATE OR REPLACE FUNCTION public.decide_rental_booking(
  p_booking_id UUID,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.rental_bookings%ROWTYPE;
  v_owner_user_id UUID;
BEGIN
  SELECT * INTO v_booking FROM public.rental_bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found.' USING ERRCODE = 'P0001';
  END IF;

  SELECT eo.user_id INTO v_owner_user_id
  FROM public.equipment e JOIN public.equipment_owners eo ON eo.id = e.owner_id
  WHERE e.id = v_booking.equipment_id;

  IF v_owner_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Not permitted.' USING ERRCODE = '42501';
  END IF;
  IF v_booking.status <> 'REQUESTED' THEN
    RAISE EXCEPTION 'Booking already decided.' USING ERRCODE = 'P0001';
  END IF;

  IF p_decision = 'APPROVE' THEN
    -- GiST EXCLUDE constraint automatically prevents concurrent overlapping approvals
    INSERT INTO public.equipment_availability (equipment_id, period, type, booking_id)
    VALUES (v_booking.equipment_id, v_booking.period, 'held', v_booking.id);

    UPDATE public.rental_bookings
    SET status = 'APPROVED_AWAITING_PAYMENT', expires_at = NOW() + INTERVAL '30 minutes'
    WHERE id = v_booking.id;

    -- Auto-reject other overlapping REQUESTED bookings
    UPDATE public.rental_bookings
    SET status = 'REJECTED', rejection_reason = 'Dates were approved for another booking.'
    WHERE equipment_id = v_booking.equipment_id
      AND id <> v_booking.id
      AND status = 'REQUESTED'
      AND period && v_booking.period;
  ELSIF p_decision = 'REJECT' THEN
    UPDATE public.rental_bookings
    SET status = 'REJECTED', rejection_reason = COALESCE(NULLIF(trim(p_reason), ''), 'Declined by owner')
    WHERE id = v_booking.id;
  ELSE
    RAISE EXCEPTION 'Invalid decision.' USING ERRCODE = '22023';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_rental_booking(p_booking_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_booking public.rental_bookings%ROWTYPE;
BEGIN
  SELECT * INTO v_booking FROM public.rental_bookings WHERE id = p_booking_id FOR UPDATE;
  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found.' USING ERRCODE = 'P0001';
  END IF;
  IF v_booking.status IN ('IN_USE', 'RETURNED', 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED') THEN
    RAISE EXCEPTION 'Booking cannot be cancelled at stage %.', v_booking.status USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.rental_bookings SET status = 'CANCELLED' WHERE id = p_booking_id;
  DELETE FROM public.equipment_availability WHERE booking_id = p_booking_id AND type = 'held';
END;
$$;
