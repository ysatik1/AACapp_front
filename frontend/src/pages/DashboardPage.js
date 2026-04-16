import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Bell, Briefcase, CalendarDays, CheckCircle2, ClipboardList, RefreshCw, Route } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { useDashboard } from '../hooks/useData';
import { formatDate, formatRelativeDueDate, formatStatus, getStatusVariant, getFullName } from '../utils/formatters';

function DashboardStat({ value, label, hint, tone = 'default' }) {
  return (
    <div className={`workspace-stat ${tone !== 'default' ? `workspace-stat-${tone}` : ''}`}>
      <div className="workspace-stat-value">{value}</div>
      <div className="workspace-stat-label">{label}</div>
      {hint ? <div className="workspace-stat-hint">{hint}</div> : null}
    </div>
  );
}

function SectionSkeleton({ rows = 4 }) {
  return (
    <div className="workspace-list">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="workspace-skeleton-row">
          <div className="workspace-skeleton-line workspace-skeleton-line-lg" />
          <div className="workspace-skeleton-line" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, text, actionTo, actionLabel }) {
  return (
    <div className="workspace-empty-state">
      <div className="workspace-empty-state-title">{title}</div>
      <div className="workspace-empty-state-text">{text}</div>
      {actionTo && actionLabel ? <Link className="btn btn-outline btn-sm" to={actionTo}>{actionLabel}</Link> : null}
    </div>
  );
}

function SimpleList({ items, loading, emptyState, renderItem }) {
  if (loading) return <SectionSkeleton />;
  if (!items?.length) return emptyState;
  return <div className="workspace-list">{items.map(renderItem)}</div>;
}

function buildActionCards({ attention, notifications, deadlines, activeAudits, procedureActions }) {
  const actions = [];
  if (attention.length) {
    actions.push({
      key: 'attention', title: 'Разобрать блокеры и просрочку', text: 'Сначала уберите всё, что уже мешает завершить аудит или закрыть замечание.', to: '/my-work', icon: AlertTriangle, badge: `${attention.length}`, tone: 'danger',
    });
  }
  if (procedureActions.length) {
    const first = procedureActions[0];
    actions.push({
      key: 'procedure', title: first.title || 'Следующий шаг по регламенту', text: first.text || 'По одному из активных аудитов нужен следующий формальный шаг.', to: first.to || '/audits', icon: Route, badge: first.audit_title || 'Процесс', tone: first.tone || 'info',
    });
  }
  if (notifications.length) {
    actions.push({
      key: 'notifications', title: 'Просмотреть новые уведомления', text: 'Проверьте назначения, ответы и новые сообщения, чтобы не пропустить следующий шаг.', to: '/notifications', icon: Bell, badge: `${notifications.length}`, tone: 'warning',
    });
  }
  if (deadlines.length) {
    actions.push({
      key: 'deadlines', title: 'Проверить ближайшие сроки', text: 'Откройте задачи с ближайшей датой и уточните, что нужно сделать сегодня.', to: deadlines[0]?.to || '/my-work', icon: CalendarDays, badge: formatRelativeDueDate(deadlines[0]?.date), tone: 'info',
    });
  }
  if (activeAudits.length) {
    actions.push({
      key: 'active', title: 'Вернуться в активные аудиты', text: 'Продолжите проверки, которые уже идут, чтобы не потерять темп работы.', to: '/audits?view=my_active', icon: Briefcase, badge: `${activeAudits.length}`, tone: 'success',
    });
  }
  if (!actions.length) {
    actions.push({
      key: 'start', title: 'Начать с базы', text: 'Сначала создайте компанию, затем шаблон аудита и после этого запланируйте первую проверку.', to: '/companies', icon: CheckCircle2, badge: 'Старт', tone: 'neutral',
    });
  }
  return actions.slice(0, 4);
}

export default function DashboardPage() {
  const dashboardState = useDashboard();
  const [hiddenChecklist, setHiddenChecklist] = useState(() => localStorage.getItem('workspace_onboarding_hidden') === '1');
  const data = dashboardState.data || {};
  const stats = data.stats || {};
  const attentionAudits = data.attention?.audits || [];
  const attentionIssues = data.attention?.issues || [];
  const attention = [...attentionAudits.map((item) => ({ type: 'audit', ...item })), ...attentionIssues.map((item) => ({ type: 'issue', ...item }))];
  const activeAudits = data.active_audits || [];
  const weekCalendar = data.week_calendar || [];
  const recentActivity = data.recent_activity || [];
  const checklist = data.onboarding || [];
  const deadlines = data.deadlines || [];
  const notifications = data.notifications || [];
  const procedureActions = data.procedure_actions || [];
  const hasChecklist = checklist.some((item) => !item.done);
  const checklistCompleted = useMemo(() => checklist.filter((item) => item.done).length, [checklist]);
  const actionCards = useMemo(() => buildActionCards({ attention, notifications: notifications.filter((item) => item.unread), deadlines, activeAudits, procedureActions }), [attention, notifications, deadlines, activeAudits, procedureActions]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Главная"
        title="Что делать прямо сейчас"
        description="Эта страница собирает срочные задачи, обязательные шаги по регламенту, активные аудиты, ближайшие даты и новые сообщения. Откройте верхний блок и начните с самого важного."
        aside={<div className="workspace-side-actions"><button className="btn btn-outline" onClick={() => dashboardState.reload()}><RefreshCw size={15} /> Обновить данные</button><Link className="btn btn-primary" to="/my-work"><Briefcase size={15} /> Открыть мою работу</Link></div>}
      >
        <HelpText>Смотрите сверху вниз: сначала срочные действия и следующий обязательный шаг по процессу, затем текущие проверки, после этого календарь и история изменений.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/audits">Список аудитов</Link>
          <Link className="btn btn-outline" to="/audit-calendar">Календарь</Link>
          <Link className="btn btn-outline" to="/notifications">Уведомления</Link>
        </QuickActions>
      </PageIntro>

      {dashboardState.error ? <div className="alert alert-error">{dashboardState.error}</div> : null}

      <div className="workspace-stats-grid">
        <DashboardStat value={stats.attention_count || 0} label="Требуют внимания" hint="Просрочка, блокеры, открытые замечания" tone={(stats.attention_count || 0) ? 'danger' : 'success'} />
        <DashboardStat value={stats.active_audits_count || 0} label="Активные аудиты" hint="Проверки, которые уже идут" />
        <DashboardStat value={stats.week_calendar_count || 0} label="На этой неделе" hint="Запланированные проверки на 7 дней" />
        <DashboardStat value={stats.procedure_actions_count || 0} label="Шаги по процессу" hint="Обязательные действия по регламенту" tone={(stats.procedure_actions_count || 0) ? 'warning' : 'default'} />
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Что сделать прямо сейчас</div><Badge variant="info">Следующий шаг</Badge></div>
        <div className="card-body">
          {dashboardState.loading ? (
            <div className="workspace-action-grid">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="workspace-skeleton-card" />)}</div>
          ) : (
            <div className="workspace-action-grid">
              {actionCards.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.key} to={item.to} className={`workspace-action-card workspace-action-card-${item.tone}`}>
                    <div className="workspace-action-card-top">
                      <span className="workspace-link-panel-icon"><Icon size={18} /></span>
                      <Badge variant={item.tone === 'danger' ? 'danger' : item.tone === 'warning' ? 'warning' : item.tone === 'success' ? 'success' : item.tone === 'info' ? 'info' : 'neutral'}>{item.badge}</Badge>
                    </div>
                    <div className="workspace-item-title">{item.title}</div>
                    <div className="workspace-muted">{item.text}</div>
                    <div className="workspace-action-card-link">Открыть <ArrowRight size={14} /></div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Следующие шаги по регламенту</div><Link className="btn btn-ghost btn-sm" to="/my-work">Открыть всё</Link></div>
          <div className="card-body">
            <SimpleList
              items={procedureActions}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="Сейчас нет обязательных шагов" text="По активным аудитам не найдено критичных пропусков процесса. Можно продолжать текущую работу по чек-листам и замечаниям." actionTo="/audits?view=my_active" actionLabel="Открыть активные аудиты" />}
              renderItem={(item) => (
                <Link key={`${item.audit_id}-${item.key}`} to={item.to || `/audits/${item.audit_id}`} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title}</div>
                    <div className="workspace-muted">{item.audit_title || 'Аудит'} · {item.current_stage_label || 'Процесс'} · {item.text}</div>
                  </div>
                  <div className="workspace-chip-row">
                    {item.due_date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.due_date)}</div> : null}
                    <Badge variant={item.tone || 'info'}>{item.tone === 'danger' ? 'Критично' : item.tone === 'warning' ? 'Важно' : item.tone === 'success' ? 'Готово' : 'Далее'}</Badge>
                  </div>
                </Link>
              )}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Требуют моего внимания</div><Link className="btn btn-ghost btn-sm" to="/my-work">Открыть всё</Link></div>
          <div className="card-body">
            <SimpleList
              items={attention}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="Сейчас критичных блокеров нет" text="Это хороший знак. Откройте активные аудиты или календарь, чтобы продолжить работу по плану." actionTo="/audits?view=my_active" actionLabel="Мои активные аудиты" />}
              renderItem={(item) => (
                <Link key={`${item.type}-${item.id}`} to={item.type === 'audit' ? `/audits/${item.id}` : '/issues'} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title || `${item.type === 'audit' ? 'Аудит' : 'Замечание'} #${item.id}`}</div>
                    <div className="workspace-muted">{item.type === 'audit' ? (item.signals || []).join(' · ') : `${getFullName(item.audit?.customer, 'Без площадки')} · ${formatRelativeDueDate(item.due_date)}`}</div>
                  </div>
                  <Badge variant={item.type === 'audit' ? 'danger' : (item.is_overdue ? 'danger' : 'warning')}>{item.type === 'audit' ? formatStatus(item.status, 'audit') : formatStatus(item.status, 'issue')}</Badge>
                </Link>
              )}
            />
          </div>
        </div>
      </div>

      {!hiddenChecklist && hasChecklist ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><div className="card-title">Быстрый старт</div><Badge variant={checklistCompleted === checklist.length ? 'success' : 'warning'}>{checklistCompleted}/{checklist.length}</Badge></div>
          <div className="card-body" style={{ display: 'grid', gap: 12 }}>
            {checklist.map((item) => (
              <Link key={item.key || item.id} to={item.to} className="workspace-check-item">
                <div className={`workspace-check-dot ${item.done ? 'is-done' : ''}`} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{item.title}</div>
                  <div className="workspace-muted">{item.done ? 'Шаг уже выполнен.' : 'Это поможет запустить работу без пустых разделов.'}</div>
                </div>
                <Badge variant={item.done ? 'success' : 'neutral'}>{item.done ? 'Готово' : 'Открыть'}</Badge>
              </Link>
            ))}
            <div><button className="btn btn-ghost btn-sm" onClick={() => { localStorage.setItem('workspace_onboarding_hidden', '1'); setHiddenChecklist(true); }}>Скрыть блок</button></div>
          </div>
        </div>
      ) : null}

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Активные аудиты</div><Link className="btn btn-ghost btn-sm" to="/audits?view=my_active">Мои активные</Link></div>
          <div className="card-body">
            <SimpleList
              items={activeAudits}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="Пока нет активных аудитов" text="Когда появится проверка в работе, она будет здесь. До этого можно открыть календарь или создать первый аудит." actionTo="/audits" actionLabel="Открыть аудиты" />}
              renderItem={(item) => (
                <Link key={item.id} to={`/audits/${item.id}`} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title || `Аудит #${item.id}`}</div>
                    <div className="workspace-muted">{item.site_name || getFullName(item.customer, 'Без площадки')} · {formatDate(item.scheduled_date)}</div>
                  </div>
                  <Badge variant={getStatusVariant(item.status)}>{formatStatus(item.status, 'audit')}</Badge>
                </Link>
              )}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Календарь на неделю</div><Link className="btn btn-ghost btn-sm" to="/audit-calendar">Открыть календарь</Link></div>
          <div className="card-body">
            <SimpleList
              items={weekCalendar}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="На неделю ничего не запланировано" text="Свободное окно можно использовать, чтобы назначить новый аудит или подготовить шаблоны." actionTo="/audit-calendar" actionLabel="Открыть календарь" />}
              renderItem={(item) => (
                <Link key={item.id} to={`/audits/${item.id}`} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title || `Аудит #${item.id}`}</div>
                    <div className="workspace-muted">{item.site_name || 'Без площадки'} · {formatDate(item.scheduled_date, 'weekday')}</div>
                  </div>
                  <div className="workspace-date-pill"><CalendarDays size={14} /> {formatRelativeDueDate(item.scheduled_date)}</div>
                </Link>
              )}
            />
          </div>
        </div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Недавняя активность</div><Badge variant="neutral">{recentActivity.length}</Badge></div>
          <div className="card-body">
            <SimpleList
              items={recentActivity}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="Пока нет недавних изменений" text="Когда в аудитах появятся новые действия, они автоматически соберутся здесь." actionTo="/audits" actionLabel="Открыть аудиты" />}
              renderItem={(item) => (
                <Link key={item.id} to={item.to || '/audits'} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title}</div>
                    <div className="workspace-muted">{item.meta}</div>
                  </div>
                  <div className="workspace-date-pill"><ClipboardList size={14} /> {formatDate(item.date, 'datetime')}</div>
                </Link>
              )}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Новые уведомления</div><Link className="btn btn-ghost btn-sm" to="/notifications">Открыть всё</Link></div>
          <div className="card-body">
            <SimpleList
              items={notifications}
              loading={dashboardState.loading}
              emptyState={<EmptyState title="Новых уведомлений нет" text="Назначения, комментарии и изменения статуса появятся здесь, как только произойдут." actionTo="/notifications" actionLabel="Открыть центр уведомлений" />}
              renderItem={(item) => (
                <Link key={item.id} to={item.href || '/notifications'} className="workspace-list-item">
                  <div>
                    <div className="workspace-item-title">{item.title}</div>
                    <div className="workspace-muted">{item.text}</div>
                  </div>
                  <Badge variant={item.unread ? 'warning' : 'neutral'}>{item.unread ? 'Новое' : 'Просмотрено'}</Badge>
                </Link>
              )}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
