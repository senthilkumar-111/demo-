export type RoleCode = 'customer' | 'farmer' | 'seller' | 'owner' | 'admin';

export type VerificationStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'suspended';

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  is_active: boolean;
}

export interface Address {
  id: string;
  user_id: string;
  label: string;
  line: string;
  village_or_city: string;
  district: string;
  state: string;
  pin_code: string;
  is_default: boolean;
}

export interface ProviderApplication {
  id: string;
  user_id: string;
  display_or_business_name: string;
  address_id: string | null;
  description?: string | null;
  gst_or_reg_no?: string | null;
  verification_status: VerificationStatus;
  rejection_reason?: string | null;
}
