'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';

interface NotificationItem {
  id: number;
  order_id: number | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationItem[]; unread_count: number }>(
        '/notifications'
      );
      setItems(res.notifications || []);
      setUnreadCount(res.unread_count || 0);
    } catch {
      // Ignore transient errors in bell
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const handleMarkRead = async (id: number) => {
    try {
      await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // Ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch('/notifications/read-all', { method: 'PATCH' });
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Order notifications"
        className="relative p-2 rounded-full border border-emerald-900/15 bg-white/80 hover:bg-emerald-50 text-forest-900 transition-colors"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-emerald-100 shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="text-xs font-bold text-gray-900">Order Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
            {loading ? (
              <div className="p-6 flex justify-center">
                <Loader2 className="h-5 w-5 text-emerald-700 animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-500">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (!n.is_read) handleMarkRead(n.id);
                  }}
                  className={`p-3.5 text-xs cursor-pointer transition-colors ${
                    n.is_read ? 'bg-white' : 'bg-emerald-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-gray-900">{n.title}</p>
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-emerald-600 shrink-0 mt-1" />}
                  </div>
                  <p className="text-gray-600 mt-0.5">{n.message}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-gray-400">
                    <span>{new Date(n.created_at).toLocaleDateString('en-IN')}</span>
                    {n.order_id && (
                      <Link
                        href={`/dashboard/kitchen/orders/${n.order_id}`}
                        onClick={() => setOpen(false)}
                        className="font-semibold text-emerald-700 hover:underline"
                      >
                        View Order
                      </Link>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
