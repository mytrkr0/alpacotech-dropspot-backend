'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '@/lib/api/auth';
import { SignInRequest, SignUpRequest, UserToken } from '@/lib/types/auth';
import { jwtDecode } from 'jwt-decode';

interface AuthContextType {
  user: UserToken | null;
  isLoading: boolean;
  signIn: (data: SignInRequest) => Promise<void>;
  signUp: (data: SignUpRequest) => Promise<void>;
  signOut: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserToken | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check for existing token on mount
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token');
      if (token) {
        try {
          const decoded = jwtDecode<UserToken>(token);
          setUser(decoded);
        } catch (error) {
          localStorage.removeItem('auth_token');
        }
      }
    }
    setIsLoading(false);
  }, []);

  const signIn = async (data: SignInRequest) => {
    const response = await authApi.signIn(data);
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', response.token);
      const decoded = jwtDecode<UserToken>(response.token);
      setUser(decoded);
      router.push('/drops');
    }
  };

  const signUp = async (data: SignUpRequest) => {
    await authApi.signUp(data);
    router.push('/signin?registered=true');
  };

  const signOut = async () => {
    try {
      await authApi.signOut();
    } catch (error) {
      // Ignore errors on signout
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('auth_token');
      }
      setUser(null);
      router.push('/signin');
    }
  };

  const contextValue = {
    user,
    isLoading,
    signIn,
    signUp,
    signOut,
    isAuthenticated: !!user,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
