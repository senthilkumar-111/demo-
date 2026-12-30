import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validateEmail } from '../lib/validation';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard/customer';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const emailErr = validateEmail(email);
    if (emailErr) {
      setFieldError(emailErr);
      return;
    }
    if (!password) {
      setFieldError('Enter your password.');
      return;
    }
    setFieldError(null);

    if (!isSupabaseConfigured) {
      setSubmitError('Supabase environment variables are not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);

    if (error) {
      setSubmitError('Invalid email or password, or too many attempts. Please check and try again.');
      return;
    }

    navigate(redirectTo, { replace: true });
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-agri-text">Sign in to AgriMart</h1>
          <p className="text-sm text-agri-muted mt-1">Access your orders, rentals, or provider dashboard.</p>
        </div>

        {submitError && <AlertBanner tone="error" message={submitError} />}
        {fieldError && <AlertBanner tone="error" message={fieldError} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="tap-target absolute right-1 top-[30px] inline-flex items-center justify-center px-2 text-agri-muted hover:text-agri-text"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-sm font-semibold text-agri-primary hover:underline py-1">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" variant="primary" fullWidth loading={loading} loadingText="Signing in...">
            Sign In
          </Button>
        </form>

        <p className="text-sm text-center text-agri-muted">
          New to AgriMart?{' '}
          <Link to="/register" className="font-semibold text-agri-primary hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
