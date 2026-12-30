import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { RoleGuard } from './components/auth/RoleGuard';
import { AppFooter } from './components/layout/AppFooter';
import { AppHeader } from './components/layout/AppHeader';
import { AuthProvider } from './context/AuthContext';
import { I18nProvider } from './context/I18nContext';
import { DashboardShellPage } from './pages/DashboardShellPage';
import { EquipmentDetailPage } from './pages/EquipmentDetailPage';
import { EquipmentRentalPage } from './pages/EquipmentRentalPage';
import { FarmerProfilePage } from './pages/FarmerProfilePage';
import { FarmProductsPage } from './pages/FarmProductsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MyOrdersPage } from './pages/MyOrdersPage';
import { MyRentalsPage } from './pages/MyRentalsPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { PasswordResetPage } from './pages/PasswordResetPage';
import { PaymentStatusPage } from './pages/PaymentStatusPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProviderApplyPage } from './pages/ProviderApplyPage';
import { RegisterPage } from './pages/RegisterPage';
import { RentalBookingPage } from './pages/RentalBookingPage';
import { StaticInfoPage } from './pages/StaticInfoPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { WishlistPage } from './pages/WishlistPage';

export function AppRoutes() {
  return (
    <div className="min-h-screen flex flex-col bg-agri-bg text-agri-text">
      <AppHeader />
      <main id="main-content" className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<PasswordResetPage />} />

          {/* Provider Applications (Authenticated Users) */}
          <Route
            path="/apply/farmer"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <ProviderApplyPage kind="farmer" />
              </RoleGuard>
            }
          />
          <Route
            path="/apply/seller"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <ProviderApplyPage kind="seller" />
              </RoleGuard>
            }
          />
          <Route
            path="/apply/owner"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <ProviderApplyPage kind="owner" />
              </RoleGuard>
            }
          />

          {/* Role Dashboards */}
          <Route
            path="/dashboard/customer"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <DashboardShellPage role="customer" />
              </RoleGuard>
            }
          />
          <Route
            path="/dashboard/farmer"
            element={
              <RoleGuard allowedRoles={['farmer']}>
                <DashboardShellPage role="farmer" />
              </RoleGuard>
            }
          />
          <Route
            path="/dashboard/seller"
            element={
              <RoleGuard allowedRoles={['seller']}>
                <DashboardShellPage role="seller" />
              </RoleGuard>
            }
          />
          <Route
            path="/dashboard/owner"
            element={
              <RoleGuard allowedRoles={['owner']}>
                <DashboardShellPage role="owner" />
              </RoleGuard>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <DashboardShellPage role="admin" />
              </RoleGuard>
            }
          />

          {/* Phase 3: Agricultural E-Commerce */}
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route
            path="/cart"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <CartPage />
              </RoleGuard>
            }
          />
          <Route
            path="/wishlist"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <WishlistPage />
              </RoleGuard>
            }
          />
          <Route
            path="/checkout"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <CheckoutPage />
              </RoleGuard>
            }
          />
          <Route
            path="/orders"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner', 'admin']}>
                <MyOrdersPage />
              </RoleGuard>
            }
          />
          <Route
            path="/orders/:id"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner', 'admin']}>
                <OrderTrackingPage />
              </RoleGuard>
            }
          />

          {/* Phase 4: Direct Farmer Marketplace */}
          <Route path="/farm-products" element={<FarmProductsPage />} />
          <Route path="/farmers/:id" element={<FarmerProfilePage />} />

          {/* Phase 5: Equipment Rental */}
          <Route path="/equipment" element={<EquipmentRentalPage />} />
          <Route path="/equipment/:id" element={<EquipmentDetailPage />} />
          <Route
            path="/equipment/:id/book"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <RentalBookingPage />
              </RoleGuard>
            }
          />
          <Route
            path="/rentals"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner', 'admin']}>
                <MyRentalsPage />
              </RoleGuard>
            }
          />

          {/* Phase 6: Payment Status */}
          <Route
            path="/payments/:id/status"
            element={
              <RoleGuard allowedRoles={['customer', 'farmer', 'seller', 'owner']}>
                <PaymentStatusPage />
              </RoleGuard>
            }
          />

          {/* Info & Legal */}
          <Route
            path="/about"
            element={
              <StaticInfoPage
                title="About AgriMart"
                description="AgriMart connects farmers, equipment owners, agricultural supply sellers, and customers in one transparent platform."
              />
            }
          />
          <Route
            path="/contact"
            element={
              <StaticInfoPage
                title="Contact Support"
                description="Reach our support team at support@agrimart.example or call during business hours (Asia/Kolkata)."
              />
            }
          />
          <Route
            path="/help"
            element={
              <StaticInfoPage
                title="Help & Complaints"
                description="Frequently asked questions and order/booking dispute assistance."
              />
            }
          />
          <Route
            path="/privacy"
            element={
              <StaticInfoPage
                title="Privacy Policy"
                description="AgriMart collects only the data needed to verify providers, process orders, and deliver equipment rentals."
              />
            }
          />
          <Route
            path="/terms"
            element={
              <StaticInfoPage
                title="Terms and Conditions"
                description="Platform sales, farm-direct orders, and equipment rental terms."
              />
            }
          />
        </Routes>
      </main>
      <AppFooter />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <I18nProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
  );
}
