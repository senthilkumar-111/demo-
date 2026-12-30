import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { formatINR } from '../lib/format';
import { CartPage } from '../pages/CartPage';
import { ProductsPage } from '../pages/ProductsPage';

const mockFetchProducts = vi.fn();
const mockFetchCategories = vi.fn();
const mockFetchCartItems = vi.fn();

vi.mock('../services/ecommerce', () => ({
  fetchProducts: () => mockFetchProducts(),
  fetchCategories: () => mockFetchCategories(),
  fetchCartItems: () => mockFetchCartItems(),
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'cust-1' }, roles: ['customer'], loading: false }),
}));

describe('Phase 3: Agricultural E-Commerce', () => {
  it('formats paise to INR currency accurately', () => {
    expect(formatINR(125050)).toBe('₹1,250.50');
    expect(formatINR(45000)).toBe('₹450.00');
  });

  it('renders products, shows Out of Stock badge, and handles zero search results with Clear all filters', async () => {
    mockFetchCategories.mockResolvedValue([{ id: 'c1', name: 'Seeds', module: 'supply', is_regulated: false }]);
    mockFetchProducts.mockResolvedValue([
      {
        id: 'p1',
        seller_id: 's1',
        category_id: 'c1',
        title: 'Hybrid Paddy Seed 25 kg',
        description: '',
        unit: '25 kg bag',
        price_paise: 120000,
        cod_enabled: true,
        is_active: true,
        category_name: 'Seeds',
        seller_name: 'Kaveri Agro',
        available_qty: 0,
      },
    ]);

    render(
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Hybrid Paddy Seed 25 kg')).toBeInTheDocument();
    expect(screen.getByText('Out of Stock')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Search products/i), { target: { value: 'nonexistent' } });
    expect(screen.getByText(/No matching products found/i)).toBeInTheDocument();

    const clearBtns = screen.getAllByRole('button', { name: /Clear all filters/i });
    fireEvent.click(clearBtns[clearBtns.length - 1]);
    expect(screen.getByText('Hybrid Paddy Seed 25 kg')).toBeInTheDocument();
  });

  it('flags price or stock changes in CartPage and disables checkout until confirmed', async () => {
    mockFetchCartItems.mockResolvedValue([
      {
        id: 'ci1',
        product_id: 'p1',
        quantity: 2,
        added_price_paise: 40000,
        product: {
          id: 'p1',
          seller_id: 's1',
          category_id: 'c1',
          title: 'NPK Fertilizer',
          description: '',
          unit: '50 kg bag',
          price_paise: 45000, // price increased since added!
          cod_enabled: true,
          is_active: true,
          seller_name: 'Green Supply Co',
          available_qty: 10,
        },
      },
    ]);

    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<CartPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Price or stock changed/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Proceed to Checkout/i })).toBeDisabled();
  });
});
