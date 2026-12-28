'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Sparkles, ExternalLink, X, Smartphone, Volume2 } from 'lucide-react';
import { getApiUrl } from '@/lib/api';
import { startVisibilityAwarePolling } from '@/lib/visibilityPolling';
import {
  isPushNotificationSupported,
  getPushPermissionState,
  subscribeToPushNotifications,
  syncPushSubscriptionProfile,
} from '@/lib/pushNotifications';

export interface NotificationItem {
  id: number;
  lecture_id: number | null;
  subject_name: string;
  lecture_num: number;
  doctor: string | null;
  title: string;
  message: string;
  icon: string;
  url: string;
  created_at: string;
}

interface NotificationBellProps {
  isGirls?: boolean;
  isDark?: boolean;
}

function formatRelativeTime(dateString: string): string {
  try {
    // Backend stores naive UTC timestamps; ensure browser parses them as UTC.
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(dateString.trim());
    const date = new Date(hasTz ? dateString : `${dateString.trim()}Z`);
    const now = new Date();
    const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));

    if (diffSec < 60) return 'الآن';
    if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} دقيقة`;
    if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} ساعة`;
    if (diffSec < 172800) return 'أمس';
    return `منذ ${Math.floor(diffSec / 86400)} أيام`;
  } catch {
    return 'مؤخراً';
  }
}

export default function NotificationBell({ isGirls = false, isDark = true }: NotificationBellProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readIds, setReadIds] = useState<Set<number>>(new Set());
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [pushStatus, setPushStatus] = useState<NotificationPermission>('default');
  const [subscribing, setSubscribing] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Load read IDs from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('portal_read_notifications');
      if (stored) {
        setReadIds(new Set(JSON.parse(stored)));
      }
      setPushStatus(getPushPermissionState());
    } catch (e) {
      console.warn('Failed reading notifications state:', e);
    }
  }, []);

  // Fetch notifications
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiUrl('/api/notifications?limit=25'));
      if (res.ok) {
        const data = await res.json();
        setNotifications(data);
      }
    } catch (err) {
      console.warn('[NotificationBell] Fetch error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Silently associate push subscription token with student profile if permission was previously granted
    syncPushSubscriptionProfile();
    // Poll every 60 seconds while visible; pause when hidden and refresh promptly on return
    return startVisibilityAwarePolling(fetchNotifications, 60000);
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !readIds.has(n.id)).length;

  const markAllAsRead = () => {
    const allIds = new Set(notifications.map((n) => n.id));
    setReadIds(allIds);
    try {
      localStorage.setItem('portal_read_notifications', JSON.stringify(Array.from(allIds)));
    } catch (e) {
      console.warn(e);
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    const updated = new Set(readIds);
    updated.add(item.id);
    setReadIds(updated);
    try {
      localStorage.setItem('portal_read_notifications', JSON.stringify(Array.from(updated)));
    } catch (e) {
      console.warn(e);
    }
    setIsOpen(false);
    router.push(item.url);
  };

  const handleEnablePush = async () => {
    setSubscribing(true);
    const res = await subscribeToPushNotifications();
    setSubscribing(false);
    setPushStatus(getPushPermissionState());
    if (res.success) {
      alert('تم تفعيل إشعارات الموبايل بنجاح! 🔔 هتصلك كل محاضرة أول بأول.');
    } else {
      alert(res.message || 'تعذر تفعيل الإشعارات.');
    }
  };

  const primaryAccent = 'var(--accent)';
  const glowShadow = 'none';

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative flex items-center justify-center w-11 h-11 rounded-xl transition-colors hover:opacity-85 cursor-pointer"
        style={{
          backgroundColor: isOpen ? 'var(--accent-soft)' : 'var(--bg-inset)',
          color: isOpen ? primaryAccent : 'var(--text-primary)',
        }}
        title="إشعارات المحاضرات الجديدة 🔔"
        aria-label="إشعارات المنصة"
      >
        <Bell
          className={`w-4 h-4 sm:w-5 sm:h-5 transition-transform duration-300 ${
            unreadCount > 0 ? 'animate-bounce text-amber-500' : ''
          }`}
        />

        {/* Unread Counter Badge — WCAG AA >= 5:1 contrast */}
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 flex items-center justify-center min-w-[20px] h-[20px] px-1 text-xs font-black text-white rounded-full transition-transform duration-300 scale-100 shadow-sm tabular-nums"
            style={{
              backgroundColor: isGirls ? '#BE123C' : '#B45309',
              boxShadow: glowShadow,
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className="fixed inset-x-2 top-16 sm:absolute sm:inset-x-auto sm:left-0 sm:top-12 z-50 w-auto sm:w-[380px] max-w-[96vw] rounded-2xl border shadow-2xl backdrop-blur-xl overflow-hidden transition-all duration-300 animate-in fade-in zoom-in-95"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-white/5">
            <div className="flex items-center gap-2">
              <span className="text-lg">📢</span>
              <span className="font-bold text-sm">أحدث المحاضرات والتنبيهات</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-[12px] font-extrabold rounded-md bg-amber-500/20 text-amber-500 border border-amber-500/30">
                  {unreadCount} جديد
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors px-2 py-1 rounded-lg hover:bg-white/10"
                  title="تعليم الكل كمقروء"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden xs:inline">قراءة الكل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Web Push Prompt Banner (if not already enabled) */}
          {pushStatus !== 'granted' && isPushNotificationSupported() && (
            <div
              className="p-3 mx-3 my-2 rounded-xl border flex items-center justify-between gap-3 bg-gradient-to-r from-amber-500/10 via-teal-500/10 to-rose-500/10"
              style={{ borderColor: 'var(--border-interactive)' }}
            >
              <div className="flex items-start gap-2.5">
                <span className="text-xl">🔔</span>
                <div>
                  <p className="text-xs font-bold leading-snug">
                    فعّل إشعارات الموبايل والكمبيوتر
                  </p>
                  <p className="text-[12px] text-muted-foreground leading-tight mt-0.5">
                    علشان يوصلك روقان كل محاضرة فور نزولها حتى والموقع مقفول!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleEnablePush}
                disabled={subscribing}
                className="px-3 py-1.5 text-xs font-bold rounded-lg text-white shadow-xs hover:scale-105 active:scale-95 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: primaryAccent }}
              >
                {subscribing ? 'جاري...' : 'تفعيل ✨'}
              </button>
            </div>
          )}

          {/* Notifications Scroll List */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-white/5 scrollbar-thin">
            {notifications.length === 0 ? (
              <div className="py-10 text-center px-4">
                <span className="text-3xl block mb-2">🌸</span>
                <p className="text-sm font-bold">لا توجد إشعارات حالياً</p>
                <p className="text-xs text-muted-foreground mt-1">
                  كل المحاضرات محدثة وجاهزة، ادخل ذاكر بروقان!
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = !readIds.has(item.id);
                const isExpanded = expandedId === item.id;
                const isLong = item.message.length > 75 || item.title.length > 34;
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      setExpandedId((prev) => (prev === item.id ? null : item.id));
                      if (isUnread) {
                        const next = new Set(readIds);
                        next.add(item.id);
                        setReadIds(next);
                        try {
                          localStorage.setItem('bsu_read_notifications', JSON.stringify(Array.from(next)));
                        } catch {}
                      }
                    }}
                    className={`flex items-start gap-3 p-3.5 transition-all duration-200 cursor-pointer hover:bg-white/5 relative ${
                      isUnread ? 'bg-amber-500/5' : 'opacity-90'
                    }`}
                  >
                    {/* Unread indicator dot */}
                    {isUnread && (
                      <span
                        className="absolute right-1.5 top-5 w-2 h-2 rounded-full animate-ping"
                        style={{ backgroundColor: isGirls ? '#F43F5E' : '#0D9488' }}
                      />
                    )}

                    {/* Subject Icon */}
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0 border shadow-xs"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: isUnread ? primaryAccent : 'var(--border-subtle)',
                      }}
                    >
                      {item.icon}
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 pr-1">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className={`font-extrabold text-xs text-foreground leading-snug ${isExpanded ? '' : 'truncate'}`}>
                          {item.title}
                        </span>
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium shrink-0 pt-0.5">
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </div>
                      <p className={`text-xs text-muted-foreground leading-relaxed whitespace-pre-line ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {item.message}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        {item.doctor && (
                          <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-foreground/80">
                            👨‍🏫 {item.doctor}
                          </span>
                        )}
                        {isLong && (
                          <span className="text-[11px] font-bold text-muted-foreground hover:text-foreground">
                            {isExpanded ? 'إخفاء' : 'اقرأ الكل'}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNotificationClick(item);
                          }}
                          className="inline-flex items-center gap-1 text-[12px] font-bold text-teal-500 hover:underline mr-auto cursor-pointer"
                        >
                          <span>افتح المحاضرة</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="p-2.5 text-center border-t border-white/10 bg-white/5">
            <span className="text-[12px] text-muted-foreground">
              منصة تانية رياضيات • كلية التربية جامعة بني سويف 💖
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
