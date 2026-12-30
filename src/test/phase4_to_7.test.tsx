import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DashboardShellPage } from '../pages/DashboardShellPage';
import { computePricePerKgPaise, FarmProductsPage } from '../pages/FarmProductsPage';
import { PaymentStatusPage } from '../pages/PaymentStatusPage';
import { RentalBookingPage } from '../pages/RentalBookingPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' }, profile: { name: 'Admin User' }, roles: ['admin'], loading: false }),
}));

describe('Phase 4: Farm Direct Marketplace', () => {
  it('computes price per kg accurately for bag and kg listings', () => {
    expect(computePricePerKgPaise({ unit: 'kg', price_paise: 5200, bag_weight_kg: null })).toBe(5200);
    expect(computePricePerKgPaise({ unit: 'bag', price_paise: 130000, bag_weight_kg: 25 })).toBe(5200);
  });

  it('offers manual District / PIN entry when location is set', () => {
    render(
      <MemoryRouter>
        <FarmProductsPage />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Set District \/ PIN/i }));
    expect(screen.getByLabelText(/6-digit PIN code/i)).toBeInTheDocument();
  });
});

describe('Phase 5: Equipment Rental Booking', () => {
  it('validates that start and end dates are required before requesting a server quote', () => {
    render(
      <MemoryRouter initialEntries={['/equipment/eq-1/book']}>
        <Routes>
          <Route path="/equipment/:id/book" element={<RentalBookingPage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Get Server Price Quote/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Select both start and end date\/time/i);
  });
});

describe('Phase 6: Payment Status', () => {
  it('renders awaiting payment guidance when Supabase is not configured locally', () => {
    render(
      <MemoryRouter initialEntries={['/payments/ord-1/status']}>
        <Routes>
          <Route path="/payments/:id/status" element={<PaymentStatusPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Ready for online payment via Razorpay test mode/i)).toBeInTheDocument();
  });
});

describe('Phase 7: Admin Dashboard Accessible Table Toggle', () => {
  it('toggles between metric cards and an accessible data table', () => {
    render(
      <MemoryRouter>
        <DashboardShellPage role="admin" />
      </MemoryRouter>,
    );

    const toggleBtn = screen.getByRole('button', { name: /View as table/i });
    fireEvent.click(toggleBtn);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Pending Verifications')).toBeInTheDocument();
  });
});
