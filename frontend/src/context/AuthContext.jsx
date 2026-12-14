import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/apiClient.js';

const STORAGE_KEY = 'autotrack.session';
const AuthContext = createContext(null);

// sessionStorage keeps the login across reloads but not after the browser tab closes.
function loadSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.token === 'string' && ['mechanic', 'customer'].includes(saved.role)) {
      return saved;
    }
  } catch {
    // A corrupt or unavailable session simply means signed out.
  }
  return null;
}

function saveSession(session) {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the session still works for this page.
  }
}

// Holds the signed-in user ({ token, role, id, name }) and gives the token to the API client.
// The role here only chooses which screens to show; the API enforces every permission.
export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    const saved = loadSession();
    setAuthToken(saved?.token ?? null);
    return saved;
  });

  const logout = useCallback(() => {
    setAuthToken(null);
    saveSession(null);
    setSession(null);
  }, []);

  const login = useCallback(async (role, email, password) => {
    const result = await api.login(role, email, password);
    const user = result[role];
    const next = { token: result.token, role, id: user.id, name: user.name };
    setAuthToken(next.token);
    saveSession(next);
    setSession(next);
    return next;
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const value = useMemo(() => ({ session, login, logout }), [session, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
