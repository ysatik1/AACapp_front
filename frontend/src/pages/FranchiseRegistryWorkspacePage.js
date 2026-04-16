import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCheck, FileWarning, Search, ShieldAlert } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { workspaceApi, getApiErrorMessage } from '../api';
import { formatDate } from '../utils/formatters';

const QUEUE_OPTIONS = [
  { key: 'prescriptions', label: 'Открытые предписания' },
  { key: 'remediation', label: 'Ждут отчёт об устранении' },
  { key: 'verification', label: 'Ждут верификацию' },
  { key: 'escalations', label: 'Эскалации' },
];

const SORT_OPTIONS = {
  due_date: 'По сроку',
  updated_desc: 'По последней активности',
  company: 'По партнёру',
  status: 'По статусу',
};

function QueueCard({ title, items, emptyTitle, emptyText, actionTo, actionLabel, tone = 'info' }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
        <Badge variant={tone}>{items.length}</Badge>
      </div>
      <div className="card-body workspace-list">
        {items.length === 0 ? (
          <div className="workspace-empty-state">
            <div className="workspace-empty-state-title">{emptyTitle}</div>
            <div className="workspace-empty-state-text">{emptyText}</div>
            {actionTo ? <Link className="btn btn-outline btn-sm" to={actionTo}>{actionLabel}</Link> : null}
          </div>
        ) : items.map((item) => (
          <Link key={`${title}-${item.id}`} to={item.to || '/franchise/registry'} className="workspace-list-item">
            <div>
              <div className="workspace-item-title">{item.number || item.title || item.audit_title}</div>
              <div className="workspace-muted">{item.audit_title || 'Аудит'}{item.reason ? ` · ${item.reason}` : ''}</div>
            </div>
            <div className="workspace-chip-row">
              {item.due_date ? <div className="workspace-date-pill">{formatDate(item.due_date)}</div> : null}
              {item.is_overdue ? <Badge variant="danger">Просрочено</Badge> : <Badge variant="neutral">{item.status || 'в работе'}</Badge>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default function FranchiseRegistryWorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const filters = useMemo(() => ({
    queue: searchParams.get('queue') || 'prescriptions',
    q: searchParams.get('q') || '',
    overdue_only: searchParams.get('overdue_only') === '1',
    sort_by: searchParams.get('sort_by') || 'due_date',
    page: Number(searchParams.get('page') || 1),
    page_size: Number(searchParams.get('page_size') || 12),
  }), [searchParams]);

  const load = async (nextFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const res = await workspaceApi.franchiseRegistry(nextFilters);
      setData(res?.data || {});
    } catch (e) {
      setError(getApiErrorMessage(e));
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(filters); }, [filters.queue, filters.q, filters.overdue_only, filters.sort_by, filters.page, filters.page_size]);

  const updateFilters = (patch) => {
    const next = { ...filters, ...patch };
    if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.page = 1;
    const cleaned = {};
    Object.entries(next).forEach(([key, value]) => {
      if (key === 'queue' && value === 'prescriptions') return;
      if (key === 'sort_by' && value === 'due_date') return;
      if (key === 'page' && value === 1) return;
      if (key === 'page_size' && value === 12) return;
      if (key === 'overdue_only' && !value) return;
      if (value === '' || value === null || value === undefined) return;
      cleaned[key] = value === true ? '1' : String(value);
    });
    setSearchParams(cleaned);
  };

  const summary = data?.summary || {};
  const queues = data?.queues || {};
  const registry = data?.registry || {};
  const registryItems = registry.items || [];
  const pagination = registry.pagination || { page: 1, total_pages: 1, total: registryItems.length, has_prev: false, has_next: false };

  const cards = useMemo(() => ([
    { label: 'Открытые предписания', value: summary.prescriptions_open || 0, cls: 'workspace-stat-danger', icon: <FileWarning size={16} /> },
    { label: 'Ждут отчёт', value: summary.remediation_pending || 0, cls: 'workspace-stat-warning', icon: <AlertTriangle size={16} /> },
    { label: 'Ждут верификацию', value: summary.verification_pending || 0, cls: '', icon: <CheckCheck size={16} /> },
    { label: 'Открытые эскалации', value: summary.escalations_open || 0, cls: 'workspace-stat-danger', icon: <ShieldAlert size={16} /> },
  ]), [summary]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Рабочий модуль"
        title="Реестр ПКПД и устранения"
        description="Здесь собраны обязательные действия после аудита: предписания, отчёты об устранении, верификация и эскалации. Это отдельный контур контроля, а не просто список документов."
        aside={<div className="workspace-side-actions"><button className="btn btn-outline" onClick={() => load(filters)}>Обновить</button></div>}
      >
        <HelpText>По документам после акта начинается отдельная работа: выдать предписание, дождаться отчёта об устранении, проверить доказательства и только потом закрыть аудит. Этот экран показывает именно эту очередь.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/franchise/prescriptions">Предписания</Link>
          <Link className="btn btn-outline" to="/franchise/remediation-reports">Отчёты об устранении</Link>
          <Link className="btn btn-outline" to="/franchise/closure-registry">Реестр закрытия</Link>
        </QuickActions>
      </PageIntro>

      {error ? <div className="alert alert-error">{error}</div> : null}

      <div className="workspace-stats-grid">
        {cards.map((item) => (
          <div key={item.label} className={`workspace-stat ${item.cls || ''}`}>
            <div className="workspace-chip-row" style={{ marginBottom: 8 }}>{item.icon}</div>
            <div className="workspace-stat-value">{loading ? '…' : item.value}</div>
            <div className="workspace-stat-label">{item.label}</div>
          </div>
        ))}
      </div>

      <div className="workspace-grid-two">
        <QueueCard title="Открытые предписания" items={queues.prescriptions || []} emptyTitle="Сейчас нет открытых предписаний" emptyText="Все пункты либо закрыты, либо ещё не переведены в официальный контур контроля." actionTo="/franchise/prescriptions" actionLabel="Открыть журнал предписаний" tone="warning" />
        <QueueCard title="Ожидаем отчёт об устранении" items={queues.remediation || []} emptyTitle="Ничего не ждём от партнёров" emptyText="Нет предписаний, по которым ещё не получены доказательства выполнения." actionTo="/franchise/remediation-reports" actionLabel="Открыть отчёты" tone="info" />
        <QueueCard title="Нужна верификация" items={queues.verification || []} emptyTitle="Нет отчётов на проверке" emptyText="Когда партнёр пришлёт отчёт об устранении, карточка появится здесь." actionTo="/franchise/closure-registry" actionLabel="Открыть реестр" tone="success" />
        <QueueCard title="Эскалации" items={queues.escalations || []} emptyTitle="Открытых эскалаций нет" emptyText="Сейчас нет случаев, где процесс вышел на предупреждения или ограничительные меры." actionTo="/franchise/escalations" actionLabel="Открыть журнал эскалаций" tone="danger" />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-header">
          <div className="card-title">Рабочий реестр</div>
          <div className="workspace-muted">Показано: {registryItems.length} из {pagination.total || registryItems.length}</div>
        </div>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          <div className="filter-bar audits-filter-grid" style={{ marginBottom: 0 }}>
            <label className="audits-filter-control">
              <span>Очередь</span>
              <select className="form-control" value={filters.queue} onChange={(e) => updateFilters({ queue: e.target.value })}>
                {QUEUE_OPTIONS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
              </select>
            </label>
            <div className="search-bar audits-filter-search" style={{ minWidth: 260 }}>
              <Search size={16} className="search-bar-icon" />
              <input value={filters.q} onChange={(e) => updateFilters({ q: e.target.value })} placeholder="Поиск по аудиту, партнёру, номеру или причине" />
            </div>
            <label className="audits-filter-control">
              <span>Сортировка</span>
              <select className="form-control" value={filters.sort_by} onChange={(e) => updateFilters({ sort_by: e.target.value })}>
                {Object.entries(SORT_OPTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="audits-filter-control">
              <span>На странице</span>
              <select className="form-control" value={filters.page_size} onChange={(e) => updateFilters({ page_size: Number(e.target.value), page: 1 })}>
                {[12, 25, 50].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <label className="audits-filter-control" style={{ justifyContent: 'flex-end' }}>
              <span>Фильтр</span>
              <button type="button" className={`btn ${filters.overdue_only ? 'btn-primary' : 'btn-outline'}`} onClick={() => updateFilters({ overdue_only: !filters.overdue_only })}>{filters.overdue_only ? 'Только просроченные' : 'Все записи'}</button>
            </label>
          </div>

          {loading ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : registryItems.length === 0 ? (
            <div className="workspace-empty-state">
              <div className="workspace-empty-state-title">По этим фильтрам записей нет</div>
              <div className="workspace-empty-state-text">Попробуйте сменить очередь, убрать поиск или показать не только просроченные позиции.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Документ / шаг</th>
                    <th>Аудит</th>
                    <th>Партнёр</th>
                    <th>Статус</th>
                    <th>Срок</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {registryItems.map((item) => (
                    <tr key={`${filters.queue}-${item.id}`}>
                      <td>
                        <div style={{ fontWeight: 700 }}>{item.number || item.title || item.stage || `Запись #${item.id}`}</div>
                        <div className="workspace-muted">{item.reason || item.registry_status || 'Процессный контур контроля'}</div>
                      </td>
                      <td>{item.audit_title || `Аудит #${item.audit_id}`}</td>
                      <td>{item.company || '—'}</td>
                      <td>{item.is_overdue ? <Badge variant="danger">Просрочено</Badge> : <Badge variant="neutral">{item.status || 'в работе'}</Badge>}</td>
                      <td>{formatDate(item.due_date || item.submitted_at)}</td>
                      <td><Link className="btn btn-outline btn-sm" to={item.to || '/franchise/registry'}>Открыть</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="workspace-muted">Страница {pagination.page} из {pagination.total_pages}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" disabled={!pagination.has_prev} onClick={() => updateFilters({ page: Math.max(1, (pagination.page || 1) - 1) })}>Назад</button>
            <button className="btn btn-outline btn-sm" disabled={!pagination.has_next} onClick={() => updateFilters({ page: (pagination.page || 1) + 1 })}>Вперёд</button>
          </div>
        </div>
      </div>
    </div>
  );
}
