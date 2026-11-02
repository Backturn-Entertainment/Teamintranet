import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Inbox,
  Sparkles,
  TriangleAlert,
  XCircle
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatTimeAgo } from "../../lib/format";
import type { AppNotification } from "../../lib/types";

const icons = {
  success: CheckCircle2,
  warning: TriangleAlert,
  danger: XCircle,
  info: Sparkles
};

/** Glocke mit Benachrichtigungen im Toast-Stil der Novro-Referenz. */
export function NotificationMenu() {
  const { unread, setUnread } = useAuth();
  const { error } = useToast();
  const navigate = useNavigate();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const close = () => detailsRef.current?.removeAttribute("open");

  useEffect(() => {
    const onOutsideClick = (event: PointerEvent) => {
      const element = detailsRef.current;
      if (element?.open && !element.contains(event.target as Node)) {
        element.removeAttribute("open");
      }
    };
    document.addEventListener("pointerdown", onOutsideClick);
    return () => document.removeEventListener("pointerdown", onOutsideClick);
  }, []);

  const load = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const response = await endpoints.notifications.list();
      setItems(response.items);
      setUnread(response.unread);
      setLoaded(true);
    } catch (loadError) {
      error(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  };

  const onToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
    if (event.currentTarget.open) load();
  };

  const openNotification = async (notification: AppNotification) => {
    try {
      if (!notification.read) {
        await endpoints.notifications.read(notification.id);
        setItems((current) =>
          current.map((item) => (item.id === notification.id ? { ...item, read: true } : item))
        );
        setUnread(Math.max(0, unread - 1));
      }
      close();
      if (notification.link) navigate(notification.link, { viewTransition: true });
    } catch (readError) {
      error(errorMessage(readError));
    }
  };

  const markAllRead = async () => {
    try {
      await endpoints.notifications.readAll();
      setItems((current) => current.map((item) => ({ ...item, read: true })));
      setUnread(0);
    } catch (markError) {
      error(errorMessage(markError));
    }
  };

  return (
    <details className="dropdown" ref={detailsRef} onToggle={onToggle}>
      <summary className="icon-button notification-trigger" aria-label={`Benachrichtigungen, ${unread} ungelesen`}>
        <Bell size={19} />
        {unread > 0 && <span className="notification-dot">{unread > 9 ? "9+" : unread}</span>}
      </summary>
      <div className="dropdown-panel notifications-panel">
        <div className="dropdown-heading">
          <div>
            <strong>Benachrichtigungen</strong>
            <span>{unread > 0 ? `${unread} ungelesen` : "Alles gelesen"}</span>
          </div>
          {unread > 0 && (
            <button type="button" className="text-button" onClick={markAllRead}>
              <CheckCheck size={14} /> Alle lesen
            </button>
          )}
        </div>
        <div className="notifications-list">
          {loading && !loaded && (
            <div className="notification-loading" aria-label="Benachrichtigungen werden geladen">
              {[0, 1, 2].map((key) => <span key={key} className="notification-placeholder" />)}
            </div>
          )}
          {loaded && items.length === 0 && (
            <div className="dropdown-empty">
              <Inbox size={22} />
              <p>Noch keine Benachrichtigungen.</p>
            </div>
          )}
          {items.map((notification) => {
            const Icon = icons[notification.kind] ?? Sparkles;
            return (
              <button
                key={notification.id}
                type="button"
                className={`notification-item ${notification.read ? "" : "is-unread"}`}
                onClick={() => openNotification(notification)}
              >
                <span className={`notification-icon notification-icon-${notification.kind}`}>
                  <Icon size={17} />
                </span>
                <span className="notification-text">
                  <strong>{notification.title}</strong>
                  {notification.body && <span>{notification.body}</span>}
                  <small>{formatTimeAgo(notification.createdAt)}</small>
                </span>
                {!notification.read && <span className="notification-unread" aria-label="Ungelesen" />}
              </button>
            );
          })}
        </div>
      </div>
    </details>
  );
}
