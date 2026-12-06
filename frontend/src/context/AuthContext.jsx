import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getToken, setToken } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguageState] = useState(localStorage.getItem('scamshield_lang') || 'en');
  const [elderlyMode, setElderlyModeState] = useState(localStorage.getItem('scamshield_elderly') === 'true');
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest('/auth/me');
      setUser(data.user);
      setUnreadNotifications(data.unreadNotifications || 0);
      if (data.user?.language) setLanguageState(data.user.language);
      if (typeof data.user?.elderly_mode === 'boolean') setElderlyModeState(data.user.elderly_mode);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setLanguage = async (lang) => {
    setLanguageState(lang);
    localStorage.setItem('scamshield_lang', lang);
    if (getToken()) {
      try {
        const res = await apiRequest('/auth/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ language: lang })
        });
        setUser(res.user);
      } catch {}
    }
  };

  const toggleElderlyMode = async () => {
    const next = !elderlyMode;
    setElderlyModeState(next);
    localStorage.setItem('scamshield_elderly', String(next));
    if (getToken()) {
      try {
        const res = await apiRequest('/auth/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ elderly_mode: next })
        });
        setUser(res.user);
      } catch {}
    }
  };

  const completeLogin = (token, loggedInUser) => {
    setToken(token);
    setUser(loggedInUser);
    if (loggedInUser?.language) setLanguageState(loggedInUser.language);
    if (typeof loggedInUser?.elderly_mode === 'boolean') setElderlyModeState(loggedInUser.elderly_mode);
    refreshUser();
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setUnreadNotifications(0);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        language,
        setLanguage,
        elderlyMode,
        toggleElderlyMode,
        unreadNotifications,
        refreshUser,
        completeLogin,
        logout
      }}
    >
      <div className={elderlyMode ? 'elderly-mode' : ''}>{children}</div>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
