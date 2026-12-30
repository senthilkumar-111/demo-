import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RoleGuard } from '../components/auth/RoleGuard';
import { FileUploadField } from '../components/ui/FileUploadField';
import { I18nProvider } from '../context/I18nContext';
import { HomePage } from '../pages/HomePage';
import { PasswordResetPage } from '../pages/PasswordResetPage';
import {
  validateEmail,
  validateMobile,
  validateName,
  validatePassword,
  validatePinCode,
  validateVerificationFile,
} from '../lib/validation';

// Mock AuthContext for deterministic RoleGuard tests
const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('Phase 2: Validation Rules (SRS Section 11)', () => {
  it('validates names, emails, Indian mobile numbers, passwords, and PIN codes', () => {
    expect(validateName('A')).toBeTruthy();
    expect(validateName('தமிழ் விவசாயி')).toBeNull();

    expect(validateEmail('bad-email')).toBeTruthy();
    expect(validateEmail('farmer@agrimart.in')).toBeNull();

    expect(validateMobile('1234567890')).toBeTruthy(); // must start with 6-9
    expect(validateMobile('9876543210')).toBeNull();

    expect(validatePassword('short')).toBeTruthy();
    expect(validatePassword('password123')).toBeTruthy(); // common password rejected
    expect(validatePassword('StrongFarmPass#2026')).toBeNull();

    expect(validatePinCode('012345')).toBeTruthy(); // cannot start with 0
    expect(validatePinCode('613001')).toBeNull();
  });

  it('rejects unsupported file types and oversized verification documents', () => {
    expect(validateVerificationFile({ name: 'malware.exe', type: 'application/x-msdownload', size: 1024 }, 'document')).toContain(
      'not supported',
    );
    expect(validateVerificationFile({ name: 'huge.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 }, 'document')).toContain(
      'exceeds 10 MB',
    );
    expect(validateVerificationFile({ name: 'id.pdf', type: 'application/pdf', size: 500_000 }, 'document')).toBeNull();
  });
});

describe('Phase 2: Home Page & Auth Flows', () => {
  it('renders the three prominent hero CTAs and honest empty states on HomePage', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <HomePage />
        </I18nProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Shop Farming Products/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rent Agricultural Equipment/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buy Directly from Farmers/i })).toBeInTheDocument();
    expect(screen.getByText(/No verified supply products are published yet/i)).toBeInTheDocument();
  });

  it('shows the same generic confirmation on PasswordResetPage (FR-02)', async () => {
    render(
      <MemoryRouter>
        <PasswordResetPage />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/Email address/i), { target: { value: 'unknown@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }));

    expect(await screen.findByText(/If an account exists for that email address/i)).toBeInTheDocument();
  });

  it('redirects guests to /login and blocks unauthorized roles with 403 in RoleGuard', () => {
    // 1. Guest
    mockUseAuth.mockReturnValue({ user: null, roles: [], loading: false });
    const { unmount } = render(
      <MemoryRouter initialEntries={['/dashboard/admin']}>
        <Routes>
          <Route
            path="/dashboard/admin"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <div>Admin Secret</div>
              </RoleGuard>
            }
          />
          <Route path="/login" element={<div>Login Screen</div>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    unmount();

    // 2. Customer trying to access Admin dashboard -> 403
    mockUseAuth.mockReturnValue({ user: { id: 'u1' }, roles: ['customer'], loading: false });
    render(
      <MemoryRouter initialEntries={['/dashboard/admin']}>
        <Routes>
          <Route
            path="/dashboard/admin"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <div>Admin Secret</div>
              </RoleGuard>
            }
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText(/Permission Denied \(403\)/i)).toBeInTheDocument();
    expect(screen.queryByText('Admin Secret')).not.toBeInTheDocument();
  });

  it('FileUploadField rejects invalid files and preserves error message', () => {
    const onSelect = vi.fn();
    render(<FileUploadField label="Upload ID" selectedFile={null} onFileSelect={onSelect} />);

    const input = screen.getByLabelText(/Upload ID/i) as HTMLInputElement;
    const badFile = new File(['abc'], 'script.exe', { type: 'application/x-msdownload' });
    fireEvent.change(input, { target: { files: [badFile] } });

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/not supported/i);
  });
});
