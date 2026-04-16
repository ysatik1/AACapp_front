import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Briefcase, CalendarDays, ClipboardCheck, Route, UploadCloud } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { useMyWork } from '../hooks/useData';
import { formatDate, formatRelativeDueDate, formatStatus, getStatusVariant, getFullName } from '../utils/formatters';

const TASK_META = {
  respond_assignment: { icon: ClipboardCheck, label: 'Назначение' },
  close_issue: { icon: AlertTriangle, label: 'Замечание' },
  upload_document: { icon: UploadCloud, label: 'Документ' },
  notification: { icon: Bell, label: 'Уведомление' },
  process_step: { icon: Route, label: 'Процесс' },
};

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

function TaskRow({ item }) {
  const meta = TASK_META[item.task_type] || { icon: Briefcase, label: 'Задача' };
  const Icon = meta.icon;
  return (
    <Link to={item.to} className="workspace-list-item">
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="workspace-notification-kind"><Icon size={15} /></span>
        <div>
          <div className="workspace-item-title">{item.title}</div>
          <div className="workspace-muted">{item.meta}</div>
        </div>
      </div>
      <div className="workspace-chip-row">
        {item.date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.date)}</div> : null}
        <Badge variant={item.priority || 'neutral'}>{meta.label}</Badge>
      </div>
    </Link>
  );
}

export default function MyWorkPage() {
  const myWorkState = useMyWork();
  const data = myWorkState.data || {};
  const summary = data.summary || {};
  const activeAudits = data.active_audits || [];
  const issues = data.issues || [];
  const correctiveActions = data.corrective_actions || [];
  const deadlines = data.deadlines || [];
  const inboxGroups = data.inbox_groups || [];
  const buckets = data.buckets || {};
  const procedureActions = data.procedure_actions || [];
  const totalInboxItems = inboxGroups.reduce((sum, group) => sum + (group.items?.length || 0), 0);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Персональная рабочая зона"
        title="Моя работа"
        description="Здесь собраны ваши срочные задачи. Начинайте сверху: сначала просроченное, затем обязательные шаги по процессу, после этого всё, что нужно сделать сегодня."
        aside={<div className="workspace-side-actions"><Link className="btn btn-primary" to="/audits?view=my_active"><Briefcase size={15} /> Мои активные аудиты</Link></div>}
      >
        <HelpText>Если вы не знаете, куда идти дальше, открывайте этот экран. Он показывает ближайший полезный шаг по вашим аудитам, замечаниям и обязательным документам.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/issues"><AlertTriangle size={15} /> Мои замечания</Link>
          <Link className="btn btn-outline" to="/assignment-notifications"><ClipboardCheck size={15} /> Назначения</Link>
          <Link className="btn btn-outline" to="/notifications"><Bell size={15} /> Уведомления</Link>
        </QuickActions>
      </PageIntro>

      {myWorkState.error ? <div className="alert alert-error">{myWorkState.error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{summary.overdue_count || 0}</div><div className="workspace-stat-label">Просрочено</div><div className="workspace-stat-hint">Нужно взять в работу в первую очередь</div></div>
        <div className="workspace-stat workspace-stat-warning"><div className="workspace-stat-value">{summary.today_count || 0}</div><div className="workspace-stat-label">На сегодня</div><div className="workspace-stat-hint">Задачи, которые лучше не переносить</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.procedure_steps_count || 0}</div><div className="workspace-stat-label">Шаги по регламенту</div><div className="workspace-stat-hint">Формальные действия по текущим аудитам</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.notifications_count || 0}</div><div className="workspace-stat-label">Новые уведомления</div><div className="workspace-stat-hint">Ответы, сообщения и назначения</div></div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Следующий шаг по регламенту</div><Badge variant="info">{procedureActions.length}</Badge></div>
          <div className="card-body workspace-list">
            {myWorkState.loading ? <SectionSkeleton rows={4} /> : procedureActions.length === 0 ? <EmptyState title="Сейчас нет обязательных шагов" text="По вашим аудитам не найдено пропусков процесса. Можно работать по чек-листам и замечаниям." actionTo="/audits?view=my_active" actionLabel="Открыть активные аудиты" /> : procedureActions.map((item) => (
              <Link key={`${item.audit_id}-${item.key}`} to={item.to || `/audits/${item.audit_id}`} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.audit_title || 'Аудит'} · {item.current_stage_label || 'Процесс'} · {item.text}</div>
                </div>
                <div className="workspace-chip-row">
                  {item.due_date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.due_date)}</div> : null}
                  <Badge variant={item.tone || 'info'}>{item.tone === 'danger' ? 'Критично' : item.tone === 'warning' ? 'Важно' : 'Далее'}</Badge>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Inbox задач</div>
              <div className="workspace-muted">Единый список того, что нужно сделать вам лично.</div>
            </div>
            <div className="workspace-chip-row">
              <Badge variant="danger">Просрочено: {buckets.overdue || 0}</Badge>
              <Badge variant="warning">Сегодня: {buckets.today || 0}</Badge>
              <Badge variant="neutral">Позже: {buckets.later || 0}</Badge>
            </div>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 16 }}>
            {myWorkState.loading ? <SectionSkeleton rows={5} /> : totalInboxItems === 0 ? <EmptyState title="Сейчас у вас нет срочных задач" text="Когда появится новое назначение, сообщение, дедлайн или обязательный шаг по процессу, он сразу попадёт сюда." actionTo="/audits?view=my_active" actionLabel="Мои активные аудиты" /> : inboxGroups.map((group) => (
              <div key={group.key} className="workspace-notification-group">
                <div className="workspace-notification-group-title">{group.label}</div>
                <div className="workspace-list">
                  {(group.items || []).length === 0 ? <div className="workspace-empty">Нет задач в этой группе.</div> : group.items.map((item) => <TaskRow key={item.id} item={item} />)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Мои активные аудиты</div><Badge variant="info">{activeAudits.length}</Badge></div>
          <div className="card-body workspace-list">
            {myWorkState.loading ? <SectionSkeleton rows={4} /> : activeAudits.length === 0 ? <EmptyState title="Нет активных аудитов" text="Когда вас назначат на проверку или вы создадите новую, она появится здесь." actionTo="/audits" actionLabel="Открыть список аудитов" /> : activeAudits.map((audit) => (
              <Link key={audit.id} to={`/audits/${audit.id}`} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{audit.title || `Аудит #${audit.id}`}</div>
                  <div className="workspace-muted">{audit.site_name || getFullName(audit.customer, 'Без площадки')} · {formatDate(audit.scheduled_date)}</div>
                </div>
                <Badge variant={getStatusVariant(audit.status)}>{formatStatus(audit.status, 'audit')}</Badge>
              </Link>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Мои замечания</div><Badge variant="warning">{issues.length}</Badge></div>
          <div className="card-body workspace-list">
            {myWorkState.loading ? <SectionSkeleton rows={4} /> : issues.length === 0 ? <EmptyState title="Открытых замечаний нет" text="Когда по вашим аудитам появятся вопросы, требующие исправления, они будут собраны здесь." actionTo="/issues" actionLabel="Открыть раздел замечаний" /> : issues.map((issue) => (
              <Link key={issue.id} to={issue.audit_id ? `/audits/${issue.audit_id}?tab=issues` : '/issues'} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{issue.title || `Замечание #${issue.id}`}</div>
                  <div className="workspace-muted">{getFullName(issue.audit?.customer, 'Без площадки')} · {formatDate(issue.due_date)} · {formatRelativeDueDate(issue.due_date)}</div>
                </div>
                <Badge variant={issue.is_overdue ? 'danger' : 'warning'}>{formatStatus(issue.status, 'issue')}</Badge>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Корректирующие действия</div><Badge variant="neutral">{correctiveActions.length}</Badge></div>
          <div className="card-body workspace-list">
            {myWorkState.loading ? <SectionSkeleton rows={4} /> : correctiveActions.length === 0 ? <EmptyState title="Пока нет корректирующих действий" text="Этот блок пригодится, когда по замечаниям появятся отдельные шаги с ответственными и сроками." actionTo="/corrective-actions" actionLabel="Открыть корректирующие действия" /> : correctiveActions.map((item) => (
              <Link key={item.id} to="/corrective-actions" className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title || `Действие #${item.id}`}</div>
                  <div className="workspace-muted">{getFullName(item.assignee, getFullName(item.audit?.auditor, 'Ответственный не указан'))}</div>
                </div>
                <Badge variant={item.is_overdue ? 'danger' : 'neutral'}>{item.is_overdue ? 'Просрочено' : 'В работе'}</Badge>
              </Link>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Ближайшие дедлайны</div><Badge variant="danger">{summary.overdue_count || 0} просрочено</Badge></div>
          <div className="card-body workspace-list">
            {myWorkState.loading ? <SectionSkeleton rows={4} /> : deadlines.length === 0 ? <EmptyState title="Нет ближайших сроков" text="Когда по вашим задачам появятся даты, вы увидите их здесь и сможете быстро открыть нужный экран." actionTo="/notifications" actionLabel="Открыть уведомления" /> : deadlines.map((item) => (
              <Link key={item.id} to={item.to} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.meta}</div>
                </div>
                <div className="workspace-chip-row"><div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.date)}</div><Badge variant={item.tone}>{formatRelativeDueDate(item.date)}</Badge></div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
