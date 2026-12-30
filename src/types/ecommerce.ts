export interface Category {
  id: string;
  name: string;
  module: 'supply' | 'rental' | 'farm';
  is_regulated: boolean;
}

export interface Product {
  id: string;
  seller_id: string;
  category_id: string;
  title: string;
  description: string;
  unit: string;
  price_paise: number;
  cod_enabled: boolean;
  is_active: boolean;
  category_name?: string;
  seller_name?: string;
  available_qty: number;
  image_url?: string | null;
}

export interface CartItemView {
  id: string;
  product_id: string;
  quantity: number;
  added_price_paise: number;
  product: Product;
}

export type OrderStatus =
  | 'AWAITING_CONFIRMATION'
  | 'AWAITING_PAYMENT'
  | 'PAID'
  | 'CONFIRMED'
  | 'PACKED'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'DELIVERY_FAILED'
  | 'DISPUTED';

export interface OrderRecord {
  id: string;
  order_number: string;
  type: 'SUPPLY' | 'FARM_DIRECT';
  status: OrderStatus;
  payment_method: 'ONLINE' | 'COD';
  total_paise: number;
  address_snapshot: {
    line: string;
    village_or_city: string;
    district: string;
    state: string;
    pin_code: string;
  };
  created_at: string;
  expires_at?: string | null;
}
