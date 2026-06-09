import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getToken, request, setToken, setUnauthorizedHandler } from "../../shared/lib/api";

export interface User {
  id: string;
  email: string;
  display_name: string | null;
  created_at: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => void;
}

const Ctx = createContext<AuthState>({
  user: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    if (!getToken()) {
      setLoading(false);
      return;
    }
    request<{ user: User }>("/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  async function authenticate(path: "/auth/login" | "/auth/register", email: string, password: string) {
    const r = await request<{ token: string; user: User }>(path, {
      method: "POST",
      body: { email, password },
    });
    setToken(r.token);
    setUser(r.user);
  }

  const signIn = (email: string, password: string) => authenticate("/auth/login", email, password);
  const signUp = (email: string, password: string) => authenticate("/auth/register", email, password);
  const signOut = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <Ctx.Provider value={{ user, loading, signIn, signUp, signOut }}>{children}</Ctx.Provider>
  );
}

export function useAuth() {
  return useContext(Ctx);
}
