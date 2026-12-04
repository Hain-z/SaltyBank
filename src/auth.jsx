import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './lib.js';
import { Loading } from './components/ui.jsx';

const AuthCtx = createContext(null);
const LAST_KEY = 'sb:lastCommunity';

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, communities: [], ready: false });

  const refresh = useCallback(async () => {
    try {
      const data = await api('/auth/me');
      setState({ user: data.user, communities: data.communities, ready: true });
      return data;
    } catch {
      setState((s) => ({ ...s, ready: true }));
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = {
    ...state,
    refresh,
    setSession: (data) => setState({ user: data.user, communities: data.communities || [], ready: true }),
    setUser: (user) => setState((s) => ({ ...s, user })),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' }).catch(() => {});
      localStorage.removeItem(LAST_KEY);
      setState({ user: null, communities: [], ready: true });
    },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);

export const rememberCommunity = (id) => localStorage.setItem(LAST_KEY, String(id));

/** Where a signed-in user should land: their last community, the first one, or onboarding. */
export function homePath(communities) {
  const last = Number(localStorage.getItem(LAST_KEY));
  const c = communities.find((x) => x.id === last) || communities[0];
  return c ? `/c/${c.id}` : '/start';
}

export function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}
