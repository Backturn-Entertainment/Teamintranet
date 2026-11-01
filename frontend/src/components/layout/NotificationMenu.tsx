import { useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { endpoints } from "../../lib/endpoints";
import { errorMessage } from "../../lib/api";
import { formatTimeAgo } from "../../lib/format";
import type { AppNotification } from "../../lib/types";

/** Glocke mit lazy geladenen Benachrichtigungen. */
export function NotificationMenu() {
  const { unread, setUnread } = useAuth();
  const { error } = useToast();
  const navigate = useNavigate();
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const close = () => detailsRef.current?.removeAttribute("open");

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
      if (notification.link) navigate(notification.link);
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
          {loading && !loaded && <p className="dropdown-empty">Wird geladen…</p>}
          {loaded && items.length === 0 && (
            <div className="dropdown-empty">
              <Inbox size={22} />
              <p>Noch keine Benachrichtigungen.</p>
            </div>
          )}
          {items.map((notification) => (
            <button
              key={notification.id}
              type="button"
              className={`notification-item ${notification.read ? "" : "is-unread"}`}
              onClick={() => openNotification(notification)}
            >
              <span className={`notification-kind kind-${notification.kind}`} />
              <span className="notification-text">
                <strong>{notification.title}</strong>
                {notification.body && <span>{notification.body}</span>}
                <small>{formatTimeAgo(notification.createdAt)}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </details>
  );
}
