import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import i18n from '../i18n';
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '../services/api';
import { authApi } from '../services/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, tenant: null, ready: false });

  const applySession = useCallback((data) => {
    setAccessToken(data.accessToken);
    setState({ user: data.user, tenant: data.tenant, ready: true });
    if (data.user?.language && data.user.language !== i18n.resolvedLanguage) {
      i18n.changeLanguage(data.user.language);
    }
    return data;
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setState({ user: null, tenant: null, ready: true });
  }, []);

  // Restore the session from the refresh cookie on first load
  useEffect(() => {
    setSessionExpiredHandler(clearSession);
    refreshSession().then(applySession).catch(clearSession);
  }, [applySession, clearSession]);

  const value = useMemo(() => ({
    ...state,
    login: (body) => authApi.login(body).then(applySession),
    registerGuest: (body) => authApi.registerGuest(body).then(applySession),
    registerOwner: (body) => authApi.registerOwner(body).then(applySession),
    logout: async () => {
      await authApi.logout().catch(() => {});
      clearSession();
    },
    // Re-read user + tenant (e.g. polling while an application is under review)
    refreshMe: () => authApi.me().then(({ user, tenant }) => {
      setState((s) => ({ ...s, user, tenant }));
      return { user, tenant };
    }),
    updateMe: (body) => authApi.updateMe(body).then(({ user }) => setState((s) => ({ ...s, user }))),
    // e.g. after checkout activates the plan
    setTenant: (tenant) => setState((s) => ({ ...s, tenant })),
  }), [state, applySession, clearSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
