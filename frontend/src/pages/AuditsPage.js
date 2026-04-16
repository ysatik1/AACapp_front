import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Plus, RefreshCw, Search, SlidersHorizontal } from 'lucide-react';
import { getApiErrorMessage, opsApi } from '../api';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { useAudits } from '../hooks/useData';
import { formatDate, formatStatus, getStatusVariant, getFullName } from '../utils/formatters';
import { SMART_VIEWS } from '../utils/auditSmartViews';
import { useAuth } from '../store/AuthContext';
import AuditUpsertModal from '../components/audits/AuditUpsertModal';

const SORT_OPTIONS = {
  scheduled_date: 'По плановой дате',
  updated_desc: 'По последнему обновлению',
  title: 'По названию',
  status: 'По статусу',
};

export default function AuditsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [localError, setLocalError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const initialFilters = useMemo(() => ({
    view: searchParams.get('view') || 'my_active',
    q: searchParams.get('q') || '',
    status: searchParams.get('status') || 'all',
    auditor_id: searchParams.get('auditor_id') || 'all',
    customer_id: searchParams.get('customer_id') || 'all',
    sort_by: searchParams.get('sort_by') || 'scheduled_date',
    page: Number(searchParams.get('page') || 1),
    page_size: Number(searchParams.get('page_size') || 20),
  }), [searchParams]);

  const auditsState = useAudits(initialFilters);
  const response = auditsState.data || {};
  const audits = response.items || [];
  const summary = response.summary || {};
  const auditors = response.filters?.auditors || [];
  const customers = response.filters?.customers || [];
  const filters = auditsState.filters || initialFilters;
  const pagination = response.pagination || {
    page: filters.page || 1,
    page_size: filters.page_size || 20,
    total: audits.length,
    total_pages: 1,
    has_prev: false,
    has_next: false,
  };

  // BUGFIX: Стабилизация setFilters через useCallback для корректных зависимостей
  const setFilters = useCallback((newFilters) => {
    auditsState.setFilters(newFilters);
  }, [auditsState.setFilters]);

  // BUGFIX: Добавлен setFilters в зависимости useEffect
  useEffect(() => {
    setFilters(initialFilters);
  }, [
    setFilters,
    initialFilters.view,
    initialFilters.q,
    initialFilters.status,
    initialFilters.auditor_id,
    initialFilters.customer_id,
    initialFilters.sort_by,
    initialFilters.page,
    initialFilters.page_size,
  ]);

  const canManageAudits = ['admin', 'auditor'].includes(user?.role);

  const updateFilter = (patch) => {
    const next = { ...filters, ...patch };
    if (!Object.prototype.hasOwnProperty.call(patch, 'page')) next.page = 1;
    setFilters(next);
    const cleaned = Object.fromEntries(
      Object.entries(next).filter(([, value]) => value && value !== 'all' && value !== 'scheduled_date' && value !== 'my_active' && value !== '' && value !== 1 && value !== 20)
    );
    if (next.view && next.view !== 'my_active') cleaned.view = next.view;
    if (next.sort_by && next.sort_by !== 'scheduled_date') cleaned.sort_by = next.sort_by;
    if (next.q) cleaned.q = next.q;
    setSearchParams(cleaned);
  };

  const resetFilters = () => {
    auditsState.resetFilters();
    setSearchParams({});
  };

  const handleDownload = async () => {
    setLocalError('');
    setDownloading(true);
    try {
      const res = await opsApi.auditsXlsx();
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'audits_registry.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setLocalError(getApiErrorMessage(e) || 'Не удалось выгрузить реестр аудитов');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Модуль аудитов"
        title="Аудиты"
        description="Главный модуль. Здесь собраны список аудитов, календарный контур, запросы и назначения. По умолчанию мы показываем не всё подряд, а самые полезные смарт-виды."
        aside={
          <div className="workspace-side-actions">
            <button className="btn btn-outline" onClick={() => auditsState.reload()}><RefreshCw size={15} /> Обновить</button>
            <button className="btn btn-outline" onClick={handleDownload} disabled={downloading}><Download size={15} /> {downloading ? 'Выгрузка...' : 'Экспорт XLSX'}</button>
            {canManageAudits ? <button className="btn btn-primary" onClick={() => setCreateOpen(true)}><Plus size={15} /> Новый аудит</button> : null}
          </div>
        }
      >
        <HelpText>
          Смарт-виды решают главную проблему реестра: вместо хаотичного списка вы сразу попадаете в сценарий работы — блокеры, мои активные, ближайшие проверки или недавно завершённые кейсы.
        </HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/requests">Запросы на аудит</Link>
          <Link className="btn btn-outline" to="/audit-calendar">Открыть календарь</Link>
          <Link className="btn btn-outline" to="/assignment-notifications">Мои задания</Link>
        </QuickActions>
      </PageIntro>

      {createOpen ? (
        <AuditUpsertModal
          mode="create"
          onClose={() => setCreateOpen(false)}
          onSaved={async () => {
            setCreateOpen(false);
            await auditsState.reload();
          }}
        />
      ) : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{summary.attention || 0}</div><div className="workspace-stat-label">Требуют внимания</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.active || 0}</div><div className="workspace-stat-label">Активные</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.upcoming || 0}</div><div className="workspace-stat-label">Предстоящие 7 дней</div></div>
        <div className="workspace-stat workspace-stat-success"><div className="workspace-stat-value">{summary.completed_recent || 0}</div><div className="workspace-stat-label">Завершены за 30 дней</div></div>
      </div>

      {auditsState.error || localError ? <div className="alert alert-error">{auditsState.error || localError}</div> : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          <div>
            <div className="workspace-section-label">Смарт-виды</div>
            <div className="workspace-chip-row" style={{ marginTop: 10 }}>
              {Object.values(SMART_VIEWS).map((view) => (
                <button key={view.key} className={`workspace-segment ${filters.view === view.key ? 'is-active' : ''}`} onClick={() => updateFilter({ view: view.key })}>
                  <div style={{ fontWeight: 700 }}>{view.label}</div>
                  <div className="workspace-segment-text">{view.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="filter-bar audits-filter-grid" style={{ marginBottom: 0 }}>
            <div className="search-bar audits-filter-search" style={{ minWidth: 260 }}>
              <Search size={16} className="search-bar-icon" />
              <input value={filters.q || ''} onChange={(e) => updateFilter({ q: e.target.value })} placeholder="Поиск по названию, шаблону, аудитору или площадке" />
            </div>
            <label className="audits-filter-control">
              <span><SlidersHorizontal size={14} /> Статус</span>
              <select className="form-control" value={filters.status || 'all'} onChange={(e) => updateFilter({ status: e.target.value })}>
                <option value="all">Все статусы</option>
                <option value="not_started">Не начат</option>
                <option value="in_progress">В работе</option>
                <option value="ready">Готов к завершению</option>
                <option value="completed">Завершён</option>
              </select>
            </label>
            <label className="audits-filter-control">
              <span>Аудитор</span>
              <select className="form-control" value={filters.auditor_id || 'all'} onChange={(e) => updateFilter({ auditor_id: e.target.value })}>
                <option value="all">Все аудиторы</option>
                {auditors.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
              </select>
            </label>
            <label className="audits-filter-control">
              <span>Проверяемый</span>
              <select className="form-control" value={filters.customer_id || 'all'} onChange={(e) => updateFilter({ customer_id: e.target.value })}>
                <option value="all">Все площадки / клиенты</option>
                {customers.map((item) => <option key={item.id} value={item.id}>{item.full_name}</option>)}
              </select>
            </label>
            <label className="audits-filter-control">
              <span>Сортировка</span>
              <select className="form-control" value={filters.sort_by || 'scheduled_date'} onChange={(e) => updateFilter({ sort_by: e.target.value })}>
                {Object.entries(SORT_OPTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="audits-filter-control">
              <span>На странице</span>
              <select className="form-control" value={filters.page_size || 20} onChange={(e) => updateFilter({ page_size: Number(e.target.value), page: 1 })}>
                {[10, 20, 50].map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
            </label>
            <button className="btn btn-ghost" onClick={resetFilters}>Сбросить</button>
          </div>
        </div>
      </div>

      {auditsState.loading ? (
        <div className="loading-center"><div className="spinner" /></div>
      ) : audits.length === 0 ? (
        <div className="card"><div className="card-body workspace-empty">Ничего не найдено. Попробуйте другой смарт-вид или ослабьте фильтры.</div></div>
      ) : (
        <div className="card">
          <div className="card-header"><div className="card-title">Реестр аудитов</div><div className="workspace-muted">Показано: {audits.length} из {pagination.total || audits.length}</div></div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Аудит</th>
                  <th>Статус</th>
                  <th>Шаблон</th>
                  <th>Аудитор</th>
                  <th>Проверяемый</th>
                  <th>Плановая дата</th>
                  <th>Сигналы</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {audits.map((audit) => (
                  <tr key={audit.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{audit.title || `Аудит #${audit.id}`}</div>
                      <div className="workspace-muted">{audit.site_name || audit.meta?.external_customer_name || 'Площадка не указана'}</div>
                    </td>
                    <td><Badge variant={getStatusVariant(audit.status)}>{formatStatus(audit.status, 'audit')}</Badge></td>
                    <td>{audit.template_name || '—'}</td>
                    <td>{getFullName(audit.auditor, '—')}</td>
                    <td>{getFullName(audit.customer, audit.site_name || '—')}</td>
                    <td>{formatDate(audit.scheduled_date)}</td>
                    <td>
                      <div className="workspace-chip-row">
                        {(audit.signals || []).length ? audit.signals.map((signal) => <Badge key={signal} variant="danger">{signal}</Badge>) : <Badge variant="neutral">ОК</Badge>}
                      </div>
                    </td>
                    <td><Link className="btn btn-outline btn-sm" to={`/audits/${audit.id}`}>Открыть аудит</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="workspace-muted">Страница {pagination.page} из {pagination.total_pages}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-outline btn-sm" disabled={!pagination.has_prev} onClick={() => updateFilter({ page: Math.max(1, (pagination.page || 1) - 1) })}>Назад</button>
              <button className="btn btn-outline btn-sm" disabled={!pagination.has_next} onClick={() => updateFilter({ page: (pagination.page || 1) + 1 })}>Вперёд</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
