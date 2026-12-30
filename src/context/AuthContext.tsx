import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RoleCode, UserProfile } from '../types/auth';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  roles: RoleCode[];
  activeRole: RoleCode;
  loading: boolean;
  sessionExpired: boolean;
  clearSessionExpired: () => void;
  switchRole: (role: RoleCode) => void;
  hasRole: (role: RoleCode) => boolean;
  refreshAccount: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [roles, setRoles] = useState<RoleCode[]>([]);
  const [activeRole, setActiveRole] = useState<RoleCode>('customer');
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const loadAccountData = useCallback(async (uid: string) => {
    if (!isSupabaseConfigured) return;

    const [{ data: profileData }, { data: roleRows }] = await Promise.all([
      supabase.from('profiles').select('id, name, email, mobile, is_active').eq('id', uid).maybeSingle(),
      supabase
        .from('user_roles')
        .select('status, roles(code)')
        .eq('user_id', uid)
        .eq('status', 'active'),
    ]);

    if (profileData) {
      setProfile(profileData as UserProfile);
    }

    const activeCodes: RoleCode[] = [];
    if (Array.isArray(roleRows)) {
      for (const row of roleRows as Array<{ roles: { code: RoleCode } | { code: RoleCode }[] | null }>) {
        const r = Array.isArray(row.roles) ? row.roles[0] : row.roles;
        if (r?.code) activeCodes.push(r.code);
      }
    }
    const finalRoles: RoleCode[] = activeCodes.length > 0 ? activeCodes : ['customer'];
    setRoles(finalRoles);
    setActiveRole((prev) => (finalRoles.includes(prev) ? prev : finalRoles[0]));
  }, []);

  const refreshAccount = useCallback(async () => {
    if (user?.id) {
      await loadAccountData(user.id);
    }
  }, [loadAccountData, user?.id]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        loadAccountData(data.session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (event === 'SIGNED_OUT') {
        setProfile(null);
        setRoles([]);
        setActiveRole('customer');
      } else if (event === 'TOKEN_REFRESHED' && !nextSession) {
        setSessionExpired(true);
      } else if (nextSession?.user) {
        loadAccountData(nextSession.user.id);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadAccountData]);

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
    setActiveRole('customer');
  }, []);

  const switchRole = useCallback(
    (role: RoleCode) => {
      if (roles.includes(role)) {
        setActiveRole(role);
      }
    },
    [roles],
  );

  const hasRole = useCallback((role: RoleCode) => roles.includes(role), [roles]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        roles,
        activeRole,
        loading,
        sessionExpired,
        clearSessionExpired: () => setSessionExpired(false),
        switchRole,
        hasRole,
        refreshAccount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
