import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, setAuthToken } from "../services/api";

const AuthContext = createContext(null);
const TOKEN_KEY = "esa_jwt_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (!token) return setLoading(false);
      setAuthToken(token);
      try {
        setUser(await api.me());
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setAuthToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: !!user,
      login: async (email, password) => {
        const res = await api.login({ email, password });
        await AsyncStorage.setItem(TOKEN_KEY, res.token);
        setAuthToken(res.token);
        setUser(res.user);
      },
      register: async (payload) => {
        const res = await api.register(payload);
        await AsyncStorage.setItem(TOKEN_KEY, res.token);
        setAuthToken(res.token);
        setUser(res.user);
      },
      logout: async () => {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setAuthToken(null);
        setUser(null);
      },
      refreshMe: async () => setUser(await api.me()),
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
