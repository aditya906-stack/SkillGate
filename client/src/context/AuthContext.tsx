'use client';

import React, { createContext, useState, useEffect, useContext, useCallback, useMemo, useRef } from 'react';
import api from '../utils/api';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';

interface Skill {
  _id: string;
  name: string;
  category: string;
  icon?: string;
}

interface UserSkill {
  skill: Skill;
  status: 'interested' | 'verifying' | 'verified';
  score: number;
  currentLayer?: number;
  layerScores?: { layer: number; score: number; passed: boolean; date: string }[];
}

interface User {
  _id: string;
  name: string;
  email: string;
  role: 'candidate' | 'company' | 'admin';
  skills?: UserSkill[];
  bio?: string;
  github?: string;
  linkedin?: string;
  phone?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (token: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => {},
  logout: () => {},
  isAuthenticated: false,
  refreshUser: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const userRef = useRef<User | null>(null);

  const loadUser = useCallback(async () => {
    const token = Cookies.get('token');
    if (token) {
      api.defaults.headers.common['x-auth-token'] = token;
      try {
        const res = await api.get('/auth/me');
        const nextUser = res.data as User;
        const prevUser = userRef.current;
        const same =
          !!prevUser &&
          prevUser._id === nextUser._id &&
          prevUser.role === nextUser.role &&
          (prevUser.skills?.length || 0) === (nextUser.skills?.length || 0) &&
          prevUser.name === nextUser.name &&
          prevUser.bio === nextUser.bio &&
          prevUser.github === nextUser.github &&
          prevUser.linkedin === nextUser.linkedin;
        if (!same) {
          userRef.current = nextUser;
          setUser(nextUser);
        }
      } catch (error) {
        console.error('Error loading user', error);
        Cookies.remove('token');
        delete api.defaults.headers.common['x-auth-token'];
        userRef.current = null;
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadUser();
    }, 0);
    return () => clearTimeout(id);
  }, [loadUser]);

  const refreshUser = useCallback(async () => {
    await loadUser();
  }, [loadUser]);

  const login = useCallback(async (token: string) => {
    Cookies.set('token', token, { expires: 7 });
    api.defaults.headers.common['x-auth-token'] = token;
    try {
      const res = await api.get('/auth/me');
      setUser(res.data);
      router.push('/dashboard');
    } catch (error) {
      console.error('Error fetching user after login', error);
      Cookies.remove('token');
      delete api.defaults.headers.common['x-auth-token'];
      setUser(null);
      throw error;
    }
  }, [router]);

  const logout = useCallback(() => {
    Cookies.remove('token');
    delete api.defaults.headers.common['x-auth-token'];
    setUser(null);
    router.push('/login');
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      isAuthenticated: !!user,
      refreshUser,
    }),
    [user, loading, login, logout, refreshUser]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
