import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { CartItemView, Category, OrderRecord, Product } from '../types/ecommerce';

export async function fetchCategories(module: 'supply' | 'rental' | 'farm'): Promise<Category[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, module, is_regulated')
    .eq('module', module)
    .eq('is_active', true)
    .order('name');
  if (error) throw error;
  return (data ?? []) as Category[];
}

export async function fetchProducts(): Promise<Product[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, seller_id, category_id, title, description, unit, price_paise, cod_enabled, is_active,
      categories(name),
      seller_profiles(business_name),
      inventory(available_qty)
    `,
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const cat = row.categories as { name: string } | null;
    const seller = row.seller_profiles as { business_name: string } | null;
    const inv = row.inventory as { available_qty: number } | null;
    return {
      id: row.id as string,
      seller_id: row.seller_id as string,
      category_id: row.category_id as string,
      title: row.title as string,
      description: (row.description as string) || '',
      unit: row.unit as string,
      price_paise: row.price_paise as number,
      cod_enabled: Boolean(row.cod_enabled),
      is_active: Boolean(row.is_active),
      category_name: cat?.name,
      seller_name: seller?.business_name,
      available_qty: inv?.available_qty ?? 0,
    };
  });
}

export async function fetchProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('products')
    .select(
      `
      id, seller_id, category_id, title, description, unit, price_paise, cod_enabled, is_active,
      categories(name),
      seller_profiles(business_name),
      inventory(available_qty)
    `,
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  const row = data as Record<string, unknown>;
  const cat = row.categories as { name: string } | null;
  const seller = row.seller_profiles as { business_name: string } | null;
  const inv = row.inventory as { available_qty: number } | null;

  return {
    id: row.id as string,
    seller_id: row.seller_id as string,
    category_id: row.category_id as string,
    title: row.title as string,
    description: (row.description as string) || '',
    unit: row.unit as string,
    price_paise: row.price_paise as number,
    cod_enabled: Boolean(row.cod_enabled),
    is_active: Boolean(row.is_active),
    category_name: cat?.name,
    seller_name: seller?.business_name,
    available_qty: inv?.available_qty ?? 0,
  };
}

export async function getOrCreateCartId(userId: string): Promise<string> {
  const { data: existing } = await supabase.from('carts').select('id').eq('user_id', userId).maybeSingle();
  if (existing?.id) return existing.id as string;
  const { data: created, error } = await supabase.from('carts').insert({ user_id: userId }).select('id').single();
  if (error) throw error;
  return created.id as string;
}

export async function addToCart(userId: string, product: Product, quantity: number): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('Supabase not configured');
  const cartId = await getOrCreateCartId(userId);
  const { data: existing } = await supabase
    .from('cart_items')
    .select('id, quantity')
    .eq('cart_id', cartId)
    .eq('product_id', product.id)
    .maybeSingle();

  if (existing?.id) {
    const { error } = await supabase
      .from('cart_items')
      .update({ quantity: existing.quantity + quantity, added_price_paise: product.price_paise })
      .eq('id', existing.id);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('cart_items').insert({
      cart_id: cartId,
      product_id: product.id,
      quantity,
      added_price_paise: product.price_paise,
    });
    if (error) throw error;
  }
}

export async function fetchCartItems(userId: string): Promise<CartItemView[]> {
  if (!isSupabaseConfigured) return [];
  const { data: cart } = await supabase.from('carts').select('id').eq('user_id', userId).maybeSingle();
  if (!cart?.id) return [];

  const { data, error } = await supabase
    .from('cart_items')
    .select(
      `
      id, product_id, quantity, added_price_paise,
      products(
        id, seller_id, category_id, title, description, unit, price_paise, cod_enabled, is_active,
        seller_profiles(business_name),
        inventory(available_qty)
      )
    `,
    )
    .eq('cart_id', cart.id);

  if (error) throw error;

  return (data ?? []).map((row: Record<string, unknown>) => {
    const p = row.products as Record<string, unknown>;
    const seller = p.seller_profiles as { business_name: string } | null;
    const inv = p.inventory as { available_qty: number } | null;
    return {
      id: row.id as string,
      product_id: row.product_id as string,
      quantity: row.quantity as number,
      added_price_paise: row.added_price_paise as number,
      product: {
        id: p.id as string,
        seller_id: p.seller_id as string,
        category_id: p.category_id as string,
        title: p.title as string,
        description: (p.description as string) || '',
        unit: p.unit as string,
        price_paise: p.price_paise as number,
        cod_enabled: Boolean(p.cod_enabled),
        is_active: Boolean(p.is_active),
        seller_name: seller?.business_name,
        available_qty: inv?.available_qty ?? 0,
      },
    };
  });
}

export async function createSupplyCheckout(
  addressId: string,
  paymentMethod: 'ONLINE' | 'COD',
  expectedTotalPaise: number,
): Promise<{ checkout_group_id: string; order_ids: string[]; total_paise: number; status: string }> {
  const { data, error } = await supabase.rpc('create_supply_checkout', {
    p_address_id: addressId,
    p_payment_method: paymentMethod,
    p_expected_total_paise: expectedTotalPaise,
  });
  if (error) throw error;
  return data as { checkout_group_id: string; order_ids: string[]; total_paise: number; status: string };
}

export async function fetchMyOrders(userId: string): Promise<OrderRecord[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('id, order_number, type, status, payment_method, total_paise, address_snapshot, created_at, expires_at')
    .eq('customer_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as OrderRecord[];
}

export async function cancelOrder(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_order', { p_order_id: orderId });
  if (error) throw error;
}
