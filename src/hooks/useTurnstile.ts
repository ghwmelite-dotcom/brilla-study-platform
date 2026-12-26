import { useCallback, useState } from 'react';

export function useTurnstile() {
  const [token, setToken] = useState<string | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [widgetKey, setWidgetKey] = useState(0);

  const handleVerify = useCallback((newToken: string) => {
    setToken(newToken);
    setIsVerified(true);
  }, []);

  const handleError = useCallback(() => {
    setToken(null);
    setIsVerified(false);
  }, []);

  const handleExpire = useCallback(() => {
    setToken(null);
    setIsVerified(false);
  }, []);

  const reset = useCallback(() => {
    // A submitted token is single-use. Remount the widget to obtain a fresh one.
    setWidgetKey(key => key + 1);
    setToken(null);
    setIsVerified(false);
  }, []);

  return {
    widgetKey,
    token,
    isVerified,
    handleVerify,
    handleError,
    handleExpire,
    reset,
  };
}
