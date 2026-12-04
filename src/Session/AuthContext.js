import { createContext, useEffect, useContext, useState, useCallback } from 'react';
import { isJwtExpired } from 'jwt-check-expiration';
import { auth } from './firebase';
import statusService from '../Services/statusService';

const AuthContext = createContext({
  user: null,
  loading: true,
  tokenRefreshTime: null,
  refreshToken: async () => null,
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tokenRefreshTime, setTokenRefreshTime] = useState(() => {
    const stored = localStorage.getItem('tokenRefreshTime');
    return stored ? new Date(stored) : null;
  });

  const refreshToken = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return localStorage.getItem('token');
    }
    const currentUser = auth.currentUser;
    if (currentUser) {
      const token = await currentUser.getIdToken(true);
      const now = new Date();
      localStorage.setItem('token', token);
      localStorage.setItem('tokenRefreshTime', now.toISOString());
      setTokenRefreshTime(now);
      return token;
    }
    return null;
  }, []);

  useEffect(() => {
    const unsubscribe = auth.onIdTokenChanged(async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setTokenRefreshTime(null);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('tokenRefreshTime');
      } else {
        setUser(currentUser);
        try {
          const token = await currentUser.getIdToken();
          let expired = false;
          try {
            expired = isJwtExpired(token);
          } catch (e) {
            expired = true;
          }

          if (expired) {
            await refreshToken();
          } else {
            localStorage.setItem('token', token);
            localStorage.setItem('refreshToken', currentUser.refreshToken);
            const tokenResult = await currentUser.getIdTokenResult();
            const issuedAt = tokenResult?.claims?.iat
              ? new Date(tokenResult.claims.iat * 1000)
              : new Date();
            localStorage.setItem('tokenRefreshTime', issuedAt.toISOString());
            setTokenRefreshTime(issuedAt);
          }
          console.log('Token updated in localStorage');
        } catch (err) {
          console.warn('Token check failed:', err);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [refreshToken]);

  useEffect(() => {
    const checkAndRefreshIfNeeded = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const currentUser = auth.currentUser;
      if (!currentUser) return;

      const token = localStorage.getItem('token');
      let shouldRefresh = !token;

      if (token) {
        try {
          if (isJwtExpired(token)) {
            shouldRefresh = true;
          } else {
            const tokenResult = await currentUser.getIdTokenResult();
            const expMs = tokenResult?.claims?.exp ? tokenResult.claims.exp * 1000 : 0;
            if (expMs && expMs - Date.now() < 15 * 60 * 1000) {
              shouldRefresh = true;
            }
          }
        } catch (e) {
          shouldRefresh = true;
        }
      }

      if (shouldRefresh) {
        try {
          statusService.info('Auto-refreshing session token...');
          await refreshToken();
          statusService.success('Session token refreshed');
        } catch (err) {
          console.error('Auto token refresh error:', err);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndRefreshIfNeeded();
      }
    };

    const handleWindowFocus = () => {
      checkAndRefreshIfNeeded();
    };

    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = setInterval(checkAndRefreshIfNeeded, 5 * 60 * 1000);

    return () => {
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(intervalId);
    };
  }, [refreshToken]);

  return (
    <AuthContext.Provider value={{ user, loading, tokenRefreshTime, refreshToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  return useContext(AuthContext);
};
