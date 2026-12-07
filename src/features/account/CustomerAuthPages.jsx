import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePageMetadata } from '../../utils/seo';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/forms/FormControls';

export function CustomerLoginPage() {
  usePageMetadata({ title: 'Sign In' });
  const { user, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={location.state?.from?.pathname || '/account'} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(location.state?.from?.pathname || '/account', { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid login credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-5">
        <div className="text-center">
          <h1 className="font-serif text-3xl font-medium text-ink">Welcome Back</h1>
          <p className="mt-1 text-xs text-ink-muted">Sign in to manage orders, saved addresses, and wishlist.</p>
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-[#DFB0AA] bg-[#F5E2DF] p-3 text-xs text-danger flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Email Address" id="cust-login-email" required>
            <Input id="cust-login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <FormField label="Password" id="cust-login-pass" required>
            <Input id="cust-login-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </FormField>
          <Button type="submit" className="w-full" loading={submitting}>Sign In</Button>
        </form>

        <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
          <Link to="/forgot-password" className="text-ink-muted hover:text-ink underline">Forgot password?</Link>
          <Link to="/register" className="font-medium text-sage-dark hover:underline">Create an account</Link>
        </div>
      </div>
    </div>
  );
}

export function CustomerRegisterPage() {
  usePageMetadata({ title: 'Create Account' });
  const { user, signUpCustomer } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/account" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await signUpCustomer({ email: email.trim(), password, fullName: fullName.trim() });
      if (data.session) {
        navigate('/account', { replace: true });
      } else {
        setSuccessMsg('Account created! Please check your email to verify your address before signing in.');
      }
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-5">
        <div className="text-center">
          <h1 className="font-serif text-3xl font-medium text-ink">Join ZOVII</h1>
          <p className="mt-1 text-xs text-ink-muted">Shop Happy, Live Happy. Create your customer account.</p>
        </div>

        {error && (
          <div role="alert" className="rounded-md border border-[#DFB0AA] bg-[#F5E2DF] p-3 text-xs text-danger flex gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-md border border-[#B9D3C1] bg-[#E2EDE5] p-3 text-xs text-success flex gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Full Name" id="reg-name" required>
            <Input id="reg-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </FormField>
          <FormField label="Email Address" id="reg-email" required>
            <Input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <FormField label="Password" id="reg-pass" required hint="Minimum 6 characters">
            <Input id="reg-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </FormField>
          <Button type="submit" className="w-full" loading={submitting}>Create Account</Button>
        </form>

        <p className="border-t border-border pt-4 text-center text-xs text-ink-muted">
          Already have an account? <Link to="/login" className="font-medium text-sage-dark hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  usePageMetadata({ title: 'Forgot Password' });
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await sendPasswordReset(email.trim(), '/reset-password');
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-5">
        <h1 className="font-serif text-3xl font-medium text-ink">Forgot Password</h1>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        {sent && (
          <p className="rounded bg-[#E2EDE5] p-3 text-xs text-success">
            Recovery link sent if an account exists for {email}.
          </p>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Email Address" id="fp-email" required>
            <Input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </FormField>
          <Button type="submit" className="w-full" loading={submitting}>Send Reset Link</Button>
        </form>
        <Link to="/login" className="block text-center text-xs text-ink-muted underline">Back to Sign In</Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  usePageMetadata({ title: 'Reset Password' });
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      navigate('/account', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-lg border border-border bg-surface p-7 shadow-subtle space-y-5">
        <h1 className="font-serif text-3xl font-medium text-ink">Set New Password</h1>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="New Password" id="rp-pass" required>
            <Input id="rp-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </FormField>
          <Button type="submit" className="w-full" loading={submitting}>Update Password</Button>
        </form>
      </div>
    </div>
  );
}
