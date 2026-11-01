import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";
import type { ReactNode } from "react";
import { endpoints } from "../lib/endpoints";
import { hasPermission } from "../lib/permissions";
import type { MeResponse, User } from "../lib/types";

interface AuthContextValue {
  user: User | null;
  unread: number;
  loading: boolean;
  login: (username: string, password: string) => Promise<string | null>;
  verifyTwoFactor: (challenge: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  applySession: (response: MeResponse) => void;
  setUnread: (value: number) => void;
  can: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Hält Session, eigenes Profil und die ungelesenen Meldungen zentral. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((response: MeResponse) => {
    setUser(response.user);
    setUnread(response.unreadNotifications);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await endpoints.auth.me();
      applySession(response);
    } catch {
      setUser(null);
      setUnread(0);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  useEffect(() => {
    refresh();
    const unauthorized = () => {
      setUser(null);
      setUnread(0);
    };
    window.addEventListener("intranet:unauthorized", unauthorized);
    return () => window.removeEventListener("intranet:unauthorized", unauthorized);
  }, [refresh]);

  const login = useCallback(
    async (username: string, password: string) => {
      const response = await endpoints.auth.login(username, password);
      if ("twoFactorRequired" in response) return response.challenge;
      applySession(response);
      return null;
    },
    [applySession]
  );

  const verifyTwoFactor = useCallback(
    async (challenge: string, code: string) => {
      const response = await endpoints.auth.verifyTwoFactor(challenge, code);
      applySession(response);
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await endpoints.auth.logout();
    } finally {
      setUser(null);
      setUnread(0);
    }
  }, []);

  const can = useCallback((permission: string) => hasPermission(user, permission), [user]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      unread,
      loading,
      login,
      verifyTwoFactor,
      logout,
      refresh,
      applySession,
      setUnread,
      can
    }),
    [user, unread, loading, login, verifyTwoFactor, logout, refresh, applySession, can]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth muss innerhalb des AuthProviders verwendet werden");
  return context;
}
