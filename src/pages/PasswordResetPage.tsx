import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validateEmail } from '../lib/validation';

export function PasswordResetPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError(null);
    setLoading(true);

    if (isSupabaseConfigured) {
      await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/login`,
      });
    }

    setLoading(false);
    // FR-02: Always return the same generic response regardless of account existence
    setSubmitted(true);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-agri-text">Reset your password</h1>
          <p className="text-sm text-agri-muted mt-1">
            Enter your email address to receive a single-use, expiring reset link.
          </p>
        </div>

        {submitted ? (
          <div className="space-y-4">
            <AlertBanner
              tone="info"
              message="If an account exists for that email address, we have sent password reset instructions."
            />
            <Link
              to="/login"
              className="tap-target w-full inline-flex items-center justify-center rounded-md border-2 border-agri-primary text-agri-primary font-semibold py-2.5"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Input
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              placeholder="name@example.com"
            />
            <Button type="submit" variant="primary" fullWidth loading={loading} loadingText="Sending link...">
              Send Reset Link
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
