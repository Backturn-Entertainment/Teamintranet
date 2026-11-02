import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { CheckCircle2, Sparkles, TriangleAlert, X, XCircle } from "lucide-react";

type ToastKind = "success" | "error" | "warning" | "info";

interface ToastOptions {
  title?: string;
  duration?: number;
}

interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message: string;
  duration: number;
}

interface ToastContextValue {
  push: (kind: ToastKind, message: string, options?: ToastOptions) => void;
  success: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  warning: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
let nextToastId = 1;

const defaultTitles: Record<ToastKind, string> = {
  success: "Erfolgreich",
  error: "Aktion fehlgeschlagen",
  warning: "Hinweis",
  info: "Information"
};

/** Globale Statusmeldungen im Stil der Novro-Referenz. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string, options?: ToastOptions) => {
      const id = nextToastId++;
      const duration = options?.duration ?? 4500;
      setToasts((current) => [
        ...current.slice(-2),
        {
          id,
          kind,
          title: options?.title ?? defaultTitles[kind],
          message,
          duration
        }
      ]);
      window.setTimeout(() => remove(id), duration);
    },
    [remove]
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      push,
      success: (message, options) => push("success", message, options),
      error: (message, options) => push("error", message, options),
      warning: (message, options) => push("warning", message, options),
      info: (message, options) => push("info", message, options)
    }),
    [push]
  );

  const icons: Record<ToastKind, ReactNode> = {
    success: <CheckCircle2 size={19} />,
    error: <XCircle size={19} />,
    warning: <TriangleAlert size={19} />,
    info: <Sparkles size={18} />
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-viewport" role="region" aria-label="Benachrichtigungen">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`} role="status" aria-live="polite">
            <span className="toast-icon">{icons[toast.kind]}</span>
            <div className="toast-content">
              <p className="toast-title">{toast.title}</p>
              <p className="toast-message">{toast.message}</p>
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => remove(toast.id)}
              aria-label="Meldung schließen"
            >
              <X size={15} />
            </button>
            <span
              className="toast-timer"
              style={{ animationDuration: `${toast.duration}ms` }}
              aria-hidden="true"
            />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast muss innerhalb des ToastProviders verwendet werden");
  return context;
}
