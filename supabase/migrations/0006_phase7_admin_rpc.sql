-- AgriMart Phase 7: Admin Verification, Moderation & Audit Logging RPCs

CREATE OR REPLACE FUNCTION public.admin_decide_verification(
  p_user_id UUID,
  p_provider_type TEXT,
  p_decision TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id UUID := auth.uid();
  v_role_id SMALLINT;
  v_next_status TEXT;
BEGIN
  IF NOT public.has_role(v_admin_id, 'admin') THEN
    RAISE EXCEPTION 'Forbidden: Admin role required.' USING ERRCODE = '42501';
  END IF;
  IF v_admin_id = p_user_id THEN
    RAISE EXCEPTION 'Admins cannot approve their own provider application.' USING ERRCODE = 'P0001';
  END IF;
  IF p_decision NOT IN ('APPROVE', 'REJECT', 'SUSPEND') THEN
    RAISE EXCEPTION 'Invalid decision.' USING ERRCODE = '22023';
  END IF;
  IF p_decision IN ('REJECT', 'SUSPEND') AND (p_reason IS NULL OR char_length(trim(p_reason)) < 10) THEN
    RAISE EXCEPTION 'A reason of at least 10 characters is required.' USING ERRCODE = '22023';
  END IF;

  v_next_status := CASE p_decision
    WHEN 'APPROVE' THEN 'approved'
    WHEN 'REJECT' THEN 'rejected'
    ELSE 'suspended'
  END;

  IF p_provider_type = 'farmer' THEN
    UPDATE public.farmer_profiles SET verification_status = v_next_status, rejection_reason = trim(p_reason) WHERE user_id = p_user_id;
  ELSIF p_provider_type = 'seller' THEN
    UPDATE public.seller_profiles SET verification_status = v_next_status, rejection_reason = trim(p_reason) WHERE user_id = p_user_id;
  ELSIF p_provider_type = 'owner' THEN
    UPDATE public.equipment_owners SET verification_status = v_next_status, rejection_reason = trim(p_reason) WHERE user_id = p_user_id;
  ELSE
    RAISE EXCEPTION 'Invalid provider_type.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.verification_documents
  SET status = CASE WHEN p_decision = 'APPROVE' THEN 'approved' ELSE 'rejected' END,
      reviewed_by = v_admin_id,
      reason = trim(p_reason)
  WHERE user_id = p_user_id AND provider_type = p_provider_type;

  SELECT id INTO v_role_id FROM public.roles WHERE code = p_provider_type;
  IF v_role_id IS NOT NULL THEN
    IF p_decision = 'APPROVE' THEN
      INSERT INTO public.user_roles (user_id, role_id, status)
      VALUES (p_user_id, v_role_id, 'active')
      ON CONFLICT (user_id, role_id) DO UPDATE SET status = 'active';
    ELSIF p_decision = 'SUSPEND' THEN
      UPDATE public.user_roles SET status = 'suspended' WHERE user_id = p_user_id AND role_id = v_role_id;
    END IF;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity, entity_id, after_state)
  VALUES (
    v_admin_id,
    'VERIFICATION_' || p_decision,
    p_provider_type || '_profile',
    p_user_id,
    jsonb_build_object('status', v_next_status, 'reason', p_reason)
  );
END;
$$;
