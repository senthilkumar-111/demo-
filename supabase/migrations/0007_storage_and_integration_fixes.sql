-- AgriMart Integration Fixes: Storage Buckets + Policies, Rental Handover/Return RPC, and Idempotent Scheduled Expiry

-- 1. Storage Buckets (idempotent)
INSERT INTO storage.buckets (id, name, public)
VALUES ('public-listings', 'public-listings', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('private-records', 'private-records', FALSE)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS for public-listings
DROP POLICY IF EXISTS "public_listings_read_all" ON storage.objects;
CREATE POLICY "public_listings_read_all" ON storage.objects
  FOR SELECT USING (bucket_id = 'public-listings');

DROP POLICY IF EXISTS "public_listings_auth_upload" ON storage.objects;
CREATE POLICY "public_listings_auth_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'public-listings'
    AND auth.role() = 'authenticated'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Storage RLS for private-records (verification docs, handover photos, dispute evidence, soil reports)
DROP POLICY IF EXISTS "private_records_owner_upload" ON storage.objects;
CREATE POLICY "private_records_owner_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'private-records'
    AND auth.role() = 'authenticated'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "private_records_owner_or_admin_read" ON storage.objects;
CREATE POLICY "private_records_owner_or_admin_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'private-records'
    AND (
      auth.uid()::text = (storage.foldername(name))[1]
      OR public.has_role(auth.uid(), 'admin')
    )
  );

-- 2. Rental Handover, Return & Completion RPC (UC-13)
CREATE OR REPLACE FUNCTION public.advance_rental_status(
  p_booking_id UUID,
  p_next_status TEXT,
  p_notes TEXT DEFAULT NULL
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
  FROM public.equipment e
  JOIN public.equipment_owners eo ON eo.id = e.owner_id
  WHERE e.id = v_booking.equipment_id;

  IF p_next_status IN ('IN_USE', 'RETURNED') THEN
    IF auth.uid() <> v_owner_user_id THEN
      RAISE EXCEPTION 'Only the equipment owner can record handover or return.' USING ERRCODE = '42501';
    END IF;
    IF p_next_status = 'IN_USE' AND v_booking.status <> 'CONFIRMED' THEN
      RAISE EXCEPTION 'Handover requires CONFIRMED status.' USING ERRCODE = 'P0001';
    END IF;
    IF p_next_status = 'RETURNED' AND v_booking.status <> 'IN_USE' THEN
      RAISE EXCEPTION 'Return requires IN_USE status.' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.rental_bookings
    SET status = p_next_status,
        handover_notes = CASE WHEN p_next_status = 'IN_USE' THEN COALESCE(p_notes, handover_notes) ELSE handover_notes END,
        return_notes = CASE WHEN p_next_status = 'RETURNED' THEN COALESCE(p_notes, return_notes) ELSE return_notes END
    WHERE id = p_booking_id;

  ELSIF p_next_status IN ('COMPLETED', 'DISPUTED') THEN
    IF auth.uid() <> v_booking.customer_id AND NOT public.has_role(auth.uid(), 'admin') THEN
      RAISE EXCEPTION 'Only the customer or admin can confirm completion or dispute.' USING ERRCODE = '42501';
    END IF;
    IF v_booking.status <> 'RETURNED' THEN
      RAISE EXCEPTION 'Completion or dispute requires RETURNED status.' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.rental_bookings SET status = p_next_status WHERE id = p_booking_id;
  ELSE
    RAISE EXCEPTION 'Invalid rental status transition.' USING ERRCODE = '22023';
  END IF;
END;
$$;
