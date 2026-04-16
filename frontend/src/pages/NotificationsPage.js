import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ClipboardCheck, FileText, MessageSquare, RefreshCw, ShieldAlert } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { getApiErrorMessage, notificationsApi } from '../api';
import { formatDate } from '../utils/formatters';

const KIND_META = {
  all: { label: 'Все' },
  assignment: { label: 'Назначения', icon: ClipboardCheck },
  status: { label: 'Статусы', icon: ShieldAlert },
  comment: { label: 'Комментарии', icon: MessageSquare },
  issue_message: { label: 'Замечания', icon: MessageSquare },
  request_message: { label: 'Заявки', icon: FileText },
};

function resolveNotificationHref(item) {
  if (typeof item?.href === 'string' && item.href.trim().startsWith('/')) return item.href;
  if (item?.meta?.audit_id && item.kind === 'comment') return `/audits/${item.meta.audit_id}?tab=comments`;
  if (item?.meta?.audit_id && item.kind === 'status') return `/audits/${item.meta.audit_id}?tab=history`;
  if (item?.meta?.audit_id && item.kind === 'issue_message') return `/audits/${item.meta.audit_id}?tab=issues`;
  if (item?.kind === 'assignment') return '/assignment-notifications';
  if (item?.meta?.request_id) return `/requests/${item.meta.request_id}`;
  return '/notifications';
}

function NotificationRow({ item, onOpen }) {
  const Icon = KIND_META[item.kind]?.icon || Bell;
  const destination = resolveNotificationHref(item);
  return (
    <button type="button" className={`workspace-notification-item ${item.unread ? 'is-unread' : ''}`} onClick={() => onOpen(item)}>
      <span className="workspace-notification-kind"><Icon size={15} /></span>
      <div className="workspace-notification-content">
        <div className="workspace-notification-topline">
          <span className="workspace-notification-title">{item.title}</span>
          <span className="workspace-notification-date">{formatDate(item.created_at, 'datetime')}</span>
        </div>
        {item.actor?.full_name ? <div className="workspace-notification-actor">{item.actor.full_name}</div> : null}
        <div className="workspace-notification-text">{item.text || 'Без текста'}</div>
        {destination === '/notifications' ? <div className="workspace-notification-fallback">Источник недоступен. Уведомление сохранено в центре уведомлений.</div> : null}
      </div>
      {item.unread ? <span className="workspace-notification-dot" /> : null}
    </button>
  );
}

function EmptyState({ unreadOnly }) {
  return (
    <div className="workspace-empty-state">
      <div className="workspace-empty-state-title">{unreadOnly ? 'Непрочитанных уведомлений нет' : 'Уведомлений пока нет'}</div>
      <div className="workspace-empty-state-text">Когда появится новое назначение, комментарий или изменение статуса, всё соберётся здесь по времени.</div>
      <Link className="btn btn-outline btn-sm" to="/my-work">Открыть мою работу</Link>
    </div>
  );
}

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [kind, setKind] = useState('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ items: [], groups: [], kind_stats: {}, unread_count: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await notificationsApi.list({ limit: 100, unread_only: unreadOnly, kind });
      setData(res.data || { items: [], groups: [], kind_stats: {}, unread_count: 0 });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [kind, unreadOnly]);

  useEffect(() => { load(); }, [load]);

  const openItem = async (item) => {
    try {
      if (item.unread) {
        await notificationsApi.markRead({ source_type: item.source_type, source_id: item.source_id });
      }
    } catch {
      // navigation is more important than marking read
    }
    navigate(resolveNotificationHref(item));
  };

  const markAllRead = async () => {
    try {
      await notificationsApi.markAllRead();
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const filterOptions = useMemo(() => ['all', 'assignment', 'status', 'comment', 'issue_message', 'request_message'].filter((item) => item === 'all' || data.kind_stats?.[item]), [data.kind_stats]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Центр уведомлений"
        title="Уведомления"
        description="Здесь собраны назначения на аудит, ответы, комментарии и изменения статуса. Это единая входящая лента работы."
        aside={<div className="workspace-side-actions"><button className="btn btn-outline" onClick={load}><RefreshCw size={15} /> Обновить</button><button className="btn btn-primary" onClick={markAllRead}><CheckCheck size={15} /> Прочитать всё</button></div>}
      >
        <HelpText>Используйте фильтры, чтобы быстро отделить назначения от переписки и видеть только то, что ещё не читали.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/assignment-notifications">Мои задания</Link>
          <Link className="btn btn-outline" to="/my-work">Моя работа</Link>
        </QuickActions>
      </PageIntro>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{data.unread_count || 0}</div><div className="workspace-stat-label">Непрочитанные</div><div className="workspace-stat-hint">Все новые события, которые вы ещё не открывали</div></div>
        {filterOptions.filter((item) => item !== 'all').slice(0, 3).map((item) => (
          <div className="workspace-stat" key={item}><div className="workspace-stat-value">{data.kind_stats?.[item]?.unread || 0}</div><div className="workspace-stat-label">{KIND_META[item]?.label || item}</div><div className="workspace-stat-hint">Всего: {data.kind_stats?.[item]?.total || 0}</div></div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          <div className="workspace-chip-row">
            {filterOptions.map((item) => (
              <button key={item} className={`workspace-segment workspace-segment-compact ${kind === item ? 'is-active' : ''}`} onClick={() => setKind(item)}>
                {KIND_META[item]?.label || item}
                {item !== 'all' ? <span className="workspace-segment-count">{data.kind_stats?.[item]?.unread || 0}</span> : null}
              </button>
            ))}
          </div>
          <label className="workspace-inline-check">
            <input type="checkbox" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} />
            <span>Показывать только непрочитанные</span>
          </label>
        </div>
      </div>

      <div className="card">
        <div className="card-body workspace-notifications-list-page">
          {loading ? <div className="workspace-list">{Array.from({ length: 5 }).map((_, index) => <div key={index} className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div>)}</div> : (data.groups || []).length === 0 ? <EmptyState unreadOnly={unreadOnly} /> : data.groups.map((group) => (
            <div key={group.key} className="workspace-notification-group">
              <div className="workspace-notification-group-title">{group.label}</div>
              <div className="workspace-notifications-list">
                {group.items.map((item) => <NotificationRow key={item.id} item={item} onOpen={openItem} />)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
