import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner } from '../components/ui/AlertBanner';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { validateEmail, validateMobile, validateName, validatePassword } from '../lib/validation';

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors = {
      name: validateName(name),
      email: validateEmail(email),
      mobile: validateMobile(mobile),
      password: validatePassword(password),
    };
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    if (!isSupabaseConfigured) {
      setSubmitError('Supabase environment variables are not configured yet.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: {
          name: name.trim(),
          mobile: mobile.trim(),
        },
      },
    });
    setLoading(false);

    if (error) {
      setSubmitError('Could not complete registration. Please check your details and try again.');
      return;
    }

    setRegistered(true);
  };

  if (registered) {
    return (
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="p-6 rounded-md bg-agri-surface border border-agri-primary shadow-card space-y-4">
          <h1 className="text-2xl font-bold text-agri-text">Verify your account</h1>
          <AlertBanner
            tone="success"
            message={`We sent a verification link to ${email.trim()}. Open it to activate your AgriMart customer account.`}
          />
          <Link
            to="/login"
            className="tap-target w-full inline-flex items-center justify-center rounded-md bg-agri-primary text-white font-semibold py-2.5"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10">
      <div className="p-6 rounded-md bg-agri-surface border border-agri-border shadow-card space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-agri-text">Create your AgriMart account</h1>
          <p className="text-sm text-agri-muted mt-1">
            Start as a customer. You can apply as a Farmer, Seller, or Equipment Owner after signing in.
          </p>
        </div>

        {submitError && <AlertBanner tone="error" message={submitError} />}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Full name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            helperText="2 to 100 characters (supports English, Tamil, Hindi)"
          />

          <Input
            label="Email address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            placeholder="name@example.com"
          />

          <Input
            label="10-digit Indian mobile number"
            type="tel"
            inputMode="numeric"
            required
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            error={errors.mobile}
            placeholder="9876543210"
          />

          <Input
            label="Password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            helperText="At least 10 characters; avoid common passwords"
          />

          <Button type="submit" variant="primary" fullWidth loading={loading} loadingText="Creating account...">
            Create Account
          </Button>
        </form>

        <p className="text-sm text-center text-agri-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-agri-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
