import React, { useState } from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { Lock, AlertCircle, CheckCircle2, Database } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/Button';
import { FormField, Input } from '../../components/forms/FormControls';

export function LoginPage() {
  const { session, isAuthorizedAdmin, dbStatus, signIn, sendPasswordReset, authError } = useAuth();
  const location = useLocation();
  const [mode, setMode] = useState('login'); // 'login' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  if (session && isAuthorizedAdmin) {
    const dest = location.state?.from?.pathname || '/admin';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    setResetSent(false);
    if (!email.trim()) {
      setLocalError('Email address is required.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        if (!password) {
          setLocalError('Password is required.');
          setSubmitting(false);
          return;
        }
        await signIn(email.trim(), password);
      } else {
        await sendPasswordReset(email.trim());
        setResetSent(true);
      }
    } catch (err) {
      setLocalError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-7 sm:p-8 shadow-subtle">
        <div className="mb-6 text-center">
          <p className="text-[11px] uppercase tracking-[0.2em] text-sage-dark font-semibold">
            ZOVII Administration
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-ink">
            {mode === 'login' ? 'Sign in to ZOVII Admin & Staff' : 'Reset Admin Password'}
          </h1>
          <p className="mt-1 text-xs text-ink-muted">Shop Happy, Live Happy. — Owner &amp; authorized staff portal.</p>
        </div>

        {!dbStatus.configured && (
          <div className="mb-5 rounded-md border border-[#DFC79F] bg-[#F5EBDC] p-3.5 text-xs text-[#5B3D16] flex items-start gap-2.5">
            <Database className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Supabase Not Configured</p>
              <p className="mt-0.5">
                Copy <code>.env.example</code> to <code>.env</code> with your Supabase URL and Publishable Key, and execute{' '}
                <code>database_setup.sql</code> in Supabase SQL Editor.
              </p>
            </div>
          </div>
        )}

        {(localError || authError) && (
          <div role="alert" className="mb-4 rounded-md border border-[#DFB0AA] bg-[#F5E2DF] p-3 text-xs text-danger flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{localError || authError}</span>
          </div>
        )}

        {resetSent && (
          <div className="mb-4 rounded-md border border-[#B9D3C1] bg-[#E2EDE5] p-3 text-xs text-success flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>Password recovery instructions sent if this email is registered in Supabase Auth.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Admin Email" id="admin-email" required>
            <Input
              id="admin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@zovi.example"
              disabled={!dbStatus.configured || submitting}
            />
          </FormField>

          {mode === 'login' && (
            <FormField label="Password" id="admin-password" required>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                disabled={!dbStatus.configured || submitting}
              />
            </FormField>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full"
            loading={submitting}
            disabled={!dbStatus.configured}
          >
            <Lock className="h-4 w-4" />
            {mode === 'login' ? 'Sign In' : 'Send Recovery Link'}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'reset' : 'login');
              setLocalError('');
              setResetSent(false);
            }}
            className="text-ink-muted hover:text-ink underline underline-offset-2"
          >
            {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
          </button>
          <Link to="/" className="text-sage-dark font-medium hover:underline">
            ← Back to ZOVII Store
          </Link>
        </div>
      </div>
    </div>
  );
}
