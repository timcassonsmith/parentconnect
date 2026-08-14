import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthToken } from '../api/client';

export interface User {
  email: string;
  name: string;
  picture: string;
  isAdmin: boolean;
  googleAccessToken?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  signIn: (userData: User) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  signIn: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('user').then((stored) => {
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setUser(parsed);
          setAuthToken(parsed.googleAccessToken || null);
        } catch {}
      }
      setIsLoading(false);
    });
  }, []);

  const signIn = async (userData: User) => {
    await AsyncStorage.setItem('user', JSON.stringify(userData));
    setAuthToken(userData.googleAccessToken || null);
    setUser(userData);
  };

  const signOut = async () => {
    await AsyncStorage.removeItem('user');
    setAuthToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
