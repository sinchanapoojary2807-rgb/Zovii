import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, normalizeSupabaseError, supabase } from '../../lib/supabase';
import { checkPermission } from '../../lib/permissions';
import { buildAppUrl } from '../../utils/appUrl';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [customerProfile, setCustomerProfile] = useState(null);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [dbStatus, setDbStatus] = useState({
    configured: isSupabaseConfigured,
    schemaReady: true,
    message: null,
  });

  const loadUserContexts = useCallback(async (activeSession) => {
    if (!supabase || !activeSession?.user) {
      setProfile(null);
      setCustomerProfile(null);
      setRoles([]);
      setPermissions([]);
      return;
    }

    const { data, error } = await supabase.rpc('get_my_admin_context');
    if (error) {
      const normalized = normalizeSupabaseError(error);
      if (normalized.isSchemaMissing) {
        setDbStatus({
          configured: true,
          schemaReady: false,
          message: normalized.message,
        });
      }
      setAuthError(normalized.message);
      setProfile(null);
      setCustomerProfile(null);
      setRoles([]);
      setPermissions([]);
      return;
    }

    setDbStatus({ configured: true, schemaReady: true, message: null });

    if (data && data.profile) {
      setProfile(data.profile);
      setRoles(Array.isArray(data.roles) ? data.roles : []);
      setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
    } else {
      setProfile(null);
      setRoles([]);
      setPermissions([]);
    }

    // Load or lazily provision customer_profile (gracefully ignore if Phase 2 migration not yet run)
    const custRes = await supabase
      .from('customer_profiles')
      .select('*')
      .eq('auth_user_id', activeSession.user.id)
      .maybeSingle();

    if (!custRes.error && custRes.data) {
      setCustomerProfile(custRes.data);
    } else if (!custRes.error && !custRes.data) {
      const ensured = await supabase.rpc('ensure_customer_profile');
      if (!ensured.error && ensured.data) {
        setCustomerProfile(ensured.data);
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initAuth() {
      if (!isSupabaseConfigured || !supabase) {
        if (mounted) {
          setLoading(false);
          setDbStatus({
            configured: false,
            schemaReady: false,
            message: 'Supabase environment variables (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY) are not configured.',
          });
        }
        return;
      }

      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!mounted) return;
        setSession(data.session);
        if (data.session) {
          await loadUserContexts(data.session);
        }
      } catch (err) {
        if (mounted) setAuthError(normalizeSupabaseError(err).message);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initAuth();

    if (!supabase) return () => { mounted = false; };

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthError(null);
      if (nextSession) {
        await loadUserContexts(nextSession);
      } else {
        setProfile(null);
        setCustomerProfile(null);
        setRoles([]);
        setPermissions([]);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [loadUserContexts]);

  const signIn = async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    if (data.session) {
      await loadUserContexts(data.session);
    }
    return data;
  };

  const signUpCustomer = async ({ email, password, fullName }) => {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    setAuthError(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName || '' },
        emailRedirectTo: buildAppUrl('/login'),
      },
    });
    if (error) {
      setAuthError(error.message);
      throw error;
    }
    if (data.session) {
      await loadUserContexts(data.session);
    }
    return data;
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setCustomerProfile(null);
    setRoles([]);
    setPermissions([]);
  };

  const sendPasswordReset = async (email, redirectPath = '/reset-password') => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: buildAppUrl(redirectPath),
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  };

  const refreshContext = async () => {
    if (session) await loadUserContexts(session);
  };

  const isAuthorizedAdmin = Boolean(
    profile && profile.is_admin === true && profile.status === 'active' && roles.length > 0
  );

  const can = useCallback(
    (requiredPermission) => checkPermission(roles, permissions, requiredPermission),
    [roles, permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        customerProfile,
        roles,
        permissions,
        loading,
        authError,
        dbStatus,
        isAuthorizedAdmin,
        can,
        signIn,
        signUpCustomer,
        signOut,
        sendPasswordReset,
        updatePassword,
        refreshContext,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider');
  return ctx;
}
