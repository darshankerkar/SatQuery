"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { User, UserRole } from "./types";
import {
  getStoredToken,
  setStoredToken,
  getStoredUser,
  setStoredUser,
  removeStoredToken,
  loginUser,
  registerUser,
  getCurrentUser,
  logoutUser,
} from "./api";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (identifier: string, password: string) => Promise<User>;
  register: (
    email: string,
    username: string,
    password: string,
    fullName?: string,
    role?: UserRole
  ) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Initialize and validate auth state in background
  useEffect(() => {
    let isMounted = true;
    const initAuth = async () => {
      const stored = getStoredToken();
      if (stored) {
        setToken(stored);
        const cachedUser = getStoredUser();
        if (cachedUser && isMounted) {
          setUser(cachedUser);
        }
        try {
          const profile = await getCurrentUser(stored);
          if (isMounted && profile) {
            setUser(profile);
            setStoredUser(profile);
          }
        } catch {
          // If network error occurred, keep cached user profile
          if (isMounted) {
            const fallback = getStoredUser();
            if (fallback) setUser(fallback);
          }
        }
      }
      if (isMounted) {
        setIsLoading(false);
      }
    };

    initAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const res = await loginUser(identifier, password);
      setUser(res.user);
      setToken(res.access_token);
      setStoredToken(res.access_token);
      return res.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const register = useCallback(
    async (
      email: string,
      username: string,
      password: string,
      fullName?: string,
      role: UserRole = "user"
    ): Promise<User> => {
      setIsLoading(true);
      try {
        const res = await registerUser(email, username, password, fullName, role);
        setUser(res.user);
        setToken(res.access_token);
        setStoredToken(res.access_token);
        return res.user;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const logout = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setToken(null);
      removeStoredToken();
      setIsLoading(false);
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<void> => {
    const currentToken = token || getStoredToken();
    if (!currentToken) {
      setUser(null);
      return;
    }
    const profile = await getCurrentUser(currentToken);
    setUser(profile);
  }, [token]);

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    isAuthenticated: !!user,
    isAdmin: user?.role === "admin",
    login,
    register,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
