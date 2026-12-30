-- AgriMart Phase 1 & 2: Identity, Multi-Role Access, Provider Verification & RLS
-- Safe to run on Supabase PostgreSQL 15+

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Roles lookup
CREATE TABLE IF NOT EXISTS public.roles (
  id SMALLSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE CHECK (code IN ('customer', 'farmer', 'seller', 'owner', 'admin')),
  name TEXT NOT NULL
);

INSERT INTO public.roles (code, name) VALUES
  ('customer', 'Customer'),
  ('farmer', 'Farmer'),
  ('seller', 'Product Seller'),
  ('owner', 'Equipment Owner'),
  ('admin', 'Administrator')
ON CONFLICT (code) DO NOTHING;

-- 3. User profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  email TEXT UNIQUE,
  mobile TEXT UNIQUE CHECK (mobile IS NULL OR mobile ~ '^[6-9][0-9]{9}$'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. User roles (one account may hold multiple roles)
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id SMALLINT NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_id)
);

CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper: check if a user holds an active role (used in RLS)
CREATE OR REPLACE FUNCTION public.has_role(p_user_id UUID, p_role_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id
    WHERE ur.user_id = p_user_id
      AND r.code = p_role_code
      AND ur.status = 'active'
  );
$$;

-- Auto-create profile and default 'customer' role on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer_role_id SMALLINT;
  v_name TEXT;
  v_mobile TEXT;
BEGIN
  v_name := COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''), 'AgriMart User');
  IF char_length(v_name) < 2 THEN
    v_name := 'AgriMart User';
  END IF;
  v_mobile := NULLIF(trim(NEW.raw_user_meta_data->>'mobile'), '');

  INSERT INTO public.profiles (id, name, email, mobile)
  VALUES (NEW.id, left(v_name, 100), NEW.email, v_mobile)
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_customer_role_id FROM public.roles WHERE code = 'customer';
  IF v_customer_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role_id, status)
    VALUES (NEW.id, v_customer_role_id, 'active')
    ON CONFLICT (user_id, role_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. Addresses
CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  line TEXT NOT NULL CHECK (char_length(trim(line)) >= 3),
  village_or_city TEXT NOT NULL CHECK (char_length(trim(village_or_city)) >= 2),
  district TEXT NOT NULL CHECK (char_length(trim(district)) >= 2),
  state TEXT NOT NULL CHECK (char_length(trim(state)) >= 2),
  pin_code TEXT NOT NULL CHECK (pin_code ~ '^[1-9][0-9]{5}$'),
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Provider Profiles (Farmer, Seller, Equipment Owner)
CREATE TABLE IF NOT EXISTS public.farmer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  farm_name TEXT NOT NULL CHECK (char_length(trim(farm_name)) BETWEEN 3 AND 120),
  address_id UUID REFERENCES public.addresses(id) ON DELETE SET NULL,
  description TEXT,
  verification_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (verification_status IN ('draft', 'pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.seller_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL CHECK (char_length(trim(business_name)) BETWEEN 3 AND 120),
  address_id UUID REFERENCES public.addresses(id) ON DELETE SET NULL,
  gst_or_reg_no TEXT,
  verification_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (verification_status IN ('draft', 'pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.equipment_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(trim(display_name)) BETWEEN 3 AND 120),
  address_id UUID REFERENCES public.addresses(id) ON DELETE SET NULL,
  verification_status TEXT NOT NULL DEFAULT 'draft'
    CHECK (verification_status IN ('draft', 'pending', 'approved', 'rejected', 'suspended')),
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_farmer_profiles_updated_at BEFORE UPDATE ON public.farmer_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_seller_profiles_updated_at BEFORE UPDATE ON public.seller_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_equipment_owners_updated_at BEFORE UPDATE ON public.equipment_owners FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Verification Documents (Private Storage)
CREATE TABLE IF NOT EXISTS public.verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  provider_type TEXT NOT NULL CHECK (provider_type IN ('farmer', 'seller', 'owner')),
  doc_type TEXT NOT NULL CHECK (doc_type IN ('id_proof', 'licence', 'organic_cert', 'ownership_proof')),
  storage_key TEXT NOT NULL,
  expires_on DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_verification_documents_updated_at BEFORE UPDATE ON public.verification_documents FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Platform Settings & Append-Only Audit Logs
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (key, value) VALUES
  ('payment_window_minutes', '30'::jsonb),
  ('provider_response_hours', '24'::jsonb),
  ('commission_percent', '0'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id UUID,
  before_state JSONB,
  after_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farmer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Roles: readable by anyone
CREATE POLICY "roles_select_all" ON public.roles FOR SELECT USING (TRUE);

-- Profiles: users read/update own profile; admins read all
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- User Roles: users read own roles; admins read all (mutations via RPC only)
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- Addresses: users manage own addresses
CREATE POLICY "addresses_all_own" ON public.addresses
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Provider Profiles: users manage own draft/rejected; public sees approved farm names; admins see all
CREATE POLICY "farmer_profiles_select" ON public.farmer_profiles
  FOR SELECT USING (
    verification_status = 'approved'
    OR auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "farmer_profiles_insert_own" ON public.farmer_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "farmer_profiles_update_own" ON public.farmer_profiles
  FOR UPDATE USING (auth.uid() = user_id AND verification_status IN ('draft', 'rejected'))
  WITH CHECK (auth.uid() = user_id AND verification_status IN ('draft', 'pending'));

CREATE POLICY "seller_profiles_select" ON public.seller_profiles
  FOR SELECT USING (
    verification_status = 'approved'
    OR auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "seller_profiles_insert_own" ON public.seller_profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "seller_profiles_update_own" ON public.seller_profiles
  FOR UPDATE USING (auth.uid() = user_id AND verification_status IN ('draft', 'rejected'))
  WITH CHECK (auth.uid() = user_id AND verification_status IN ('draft', 'pending'));

CREATE POLICY "equipment_owners_select" ON public.equipment_owners
  FOR SELECT USING (
    verification_status = 'approved'
    OR auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "equipment_owners_insert_own" ON public.equipment_owners
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "equipment_owners_update_own" ON public.equipment_owners
  FOR UPDATE USING (auth.uid() = user_id AND verification_status IN ('draft', 'rejected'))
  WITH CHECK (auth.uid() = user_id AND verification_status IN ('draft', 'pending'));

-- Verification Documents: owner & admin read; owner insert
CREATE POLICY "verification_docs_select" ON public.verification_documents
  FOR SELECT USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "verification_docs_insert_own" ON public.verification_documents
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Platform settings: readable by all
CREATE POLICY "platform_settings_select_all" ON public.platform_settings FOR SELECT USING (TRUE);

-- Audit logs: admin read-only
CREATE POLICY "audit_logs_admin_select" ON public.audit_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'admin'));
