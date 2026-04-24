import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const ToastContext = createContext({
  toast: null,
  showToast: () => {},
  hideToast: () => {},
});

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const hideTimer = useRef(null);

  const hideToast = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message, type = "success", durationMs = 3200) => {
      if (!message) return;
      hideToast();
      setToast({ message: String(message), type });
      hideTimer.current = setTimeout(hideToast, durationMs);
    },
    [hideToast]
  );

  useEffect(() => () => hideToast(), [hideToast]);

  const value = useMemo(() => ({ toast, showToast, hideToast }), [toast, showToast, hideToast]);

  return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToast() {
  return useContext(ToastContext);
}
