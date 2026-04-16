import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Filter, AlertTriangle, ShieldAlert, UserRound, ListChecks, ShieldCheck } from 'lucide-react';
import { getApiErrorMessage, opsApi } from '../api';

const SOURCE_META = {
  issue: { label: 'Замечание', cls: 'badge-gray' },
  franchise: { label: 'Франчайзи', cls: 'badge-blue' },
};

const STATUS_META = {
  open: { label: 'Открыто', cls: 'badge-red' },
  in_progress: { label: 'В работе', cls: 'badge-blue' },
  resolved: { label: 'Решено', cls: 'badge-green' },
  closed: { label: 'Закрыто', cls: 'badge-green' },
  awaiting_report: { label: 'Ждём отчёт', cls: 'badge-orange' },
  on_verification: { label: 'На верификации', cls: 'badge-blue' },
  partially_verified: { label: 'Частично верифицировано', cls: 'badge-orange' },
  overdue: { label: 'Просрочено', cls: 'badge-red' },
};

const ESCALATION_LABELS = {
  none: 'Нет',
  first_warning: '1-е предупреждение',
  second_warning: '2-е предупреждение',
  rights_limited: 'Ограничение прав',
  suspension: 'Приостановление',
  termination: 'Расторжение',
};

function fmtDate(dt) {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleDateString('ru-RU');
  } catch {
    return dt;
  }
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function MiniBarList({ items, onClick, emptyText = 'Нет данных' }) {
  if (!items?.length) {
    return <div className="empty-state" style={{ minHeight: 120 }}>{emptyText}</div>;
  }
  const max = Math.max(...items.map((x) => x.count || 0), 1);

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {items.map((item, idx) => {
        const width = Math.max(8, Math.round(((item.count || 0) / max) * 100));
        const clickable = typeof onClick === 'function';
        return (
          <div
            key={`${item.key || item.name}-${idx}`}
            style={{ cursor: clickable ? 'pointer' : 'default' }}
            onClick={() => clickable && onClick(item)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginBottom: 4 }}>
              <div
                style={{
                  fontSize: 13,
                  color: '#333',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.name}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{item.count}</div>
            </div>
            <div style={{ height: 8, borderRadius: 999, background: '#f0f0f0', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${width}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: idx % 2 === 0 ? '#d73a31' : '#f28b82',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function AttentionList({ items, onOpen, emptyText }) {
  if (!items?.length) {
    return <div className="empty-state" style={{ minHeight: 120 }}>{emptyText}</div>;
  }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {items.map((row) => (
        <div
          key={row.id || `${row.audit_id}-${row.audit_title}`}
          className="list-card"
          style={{ cursor: 'pointer' }}
          onClick={() => onOpen(row)}
        >
          <div className="list-card-title">{row.title || row.audit_title}</div>
          <div className="list-card-meta">
            {row.audit_title || '—'}
            {row.responsible ? ` · ${row.responsible}` : ''}
            {row.due_date ? ` · срок ${fmtDate(row.due_date)}` : ''}
            {row.reasons?.length ? ` · ${row.reasons.join(', ')}` : ''}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function CorrectiveActionsPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resyncing, setResyncing] = useState(false);
  const [payload, setPayload] = useState({
    summary: {},
    registry: [],
    charts: { source_bars: [], owner_bars: [], classification_bars: [], procedure_bars: [] },
    attention: { overdue: [], verification: [], escalation: [], blocked_closure: [] },
  });

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [classificationFilter, setClassificationFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [onlyVerification, setOnlyVerification] = useState(false);

  const reload = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await opsApi.controlMonitor();
      setPayload(res.data || {});
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  const resyncStates = async () => {
    setResyncing(true);
    setError('');
    try {
      await opsApi.controlMonitorResync();
      await reload();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setResyncing(false);
    }
  };

  const registry = payload.registry || [];
  const summary = payload.summary || {};
  const charts = payload.charts || {};
  const attention = payload.attention || {};

  const ownerOptions = useMemo(() => {
    const uniq = new Set();
    registry.forEach((row) => {
      if (row.responsible && row.responsible !== 'Не назначен' && row.responsible !== 'Не указан') {
        uniq.add(row.responsible);
      }
    });
    return Array.from(uniq).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [registry]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registry.filter((row) => {
      const haystack = [
        row.title,
        row.description,
        row.audit_title,
        row.responsible,
        row.classification,
        row.status,
        row.verification_result,
        row.procedure_label,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const matchesSearch = !q || haystack.includes(q);
      const matchesSource = sourceFilter === 'all' || row.source === sourceFilter;
      const matchesOwner = ownerFilter === 'all' || row.responsible === ownerFilter;
      const matchesOverdue = !onlyOverdue || row.overdue;
      const matchesVerification =
        !onlyVerification ||
        (row.source === 'franchise' && ['pending', 'partial', 'rejected'].includes(row.verification_result || ''));
      const matchesClass =
        classificationFilter === 'all' || String(row.classification || '').toUpperCase() === classificationFilter;

      let matchesStatus = true;
      if (statusFilter !== 'all') {
        if (statusFilter === 'closed') {
          matchesStatus = !!row.is_closed;
        } else {
          matchesStatus = row.status === statusFilter;
        }
      }

      return (
        matchesSearch &&
        matchesSource &&
        matchesOwner &&
        matchesOverdue &&
        matchesVerification &&
        matchesClass &&
        matchesStatus
      );
    });
  }, [
    registry,
    search,
    sourceFilter,
    ownerFilter,
    onlyOverdue,
    onlyVerification,
    classificationFilter,
    statusFilter,
  ]);

  const filteredSourceBars = useMemo(() => {
    const counts = { issue: 0, franchise: 0 };
    filtered.forEach((row) => {
      counts[row.source] += 1;
    });
    return [
      { key: 'issue', name: 'Обычные замечания', count: counts.issue },
      { key: 'franchise', name: 'Пункты франчайзи', count: counts.franchise },
    ].filter((x) => x.count > 0);
  }, [filtered]);

  const filteredOwnerBars = useMemo(() => {
    const counts = new Map();
    filtered.forEach((row) => {
      counts.set(row.responsible || 'Не указан', (counts.get(row.responsible || 'Не указан') || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([key, count]) => ({ key, name: key, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [filtered]);

  const filteredClassBars = useMemo(() => {
    const counts = new Map();
    filtered.forEach((row) => {
      const key = row.classification || '—';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([key, count]) => ({ key, name: key, count }))
      .sort((a, b) => b.count - a.count);
  }, [filtered]);

  const openRow = (row) => {
    navigate(row.open_url || '/audits');
  };

  const exportXlsx = async () => {
    try {
      const res = await opsApi.controlMonitorXlsx();
      downloadBlob('control_monitor.xlsx', res.data);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  if (loading) {
    return <div>Загрузка...</div>;
  }

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Мониторинг корректирующих действий</h1>
          <p>
            Единый серверный реестр по замечаниям и предписаниям франчайзи:
            сроки, доказательства, верификация, просрочки, эскалация и блокировки закрытия.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-outline" onClick={resyncStates} disabled={resyncing}>
            {resyncing ? 'Пересчёт...' : 'Пересчитать статусы'}
          </button>
          <button className="btn btn-outline" onClick={exportXlsx}>
            <Download size={16} style={{ marginRight: 6 }} />
            Экспорт XLSX
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      {(payload.recommended_actions || []).length ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header">
            <div className="card-title">Рекомендованные действия</div>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 12 }}>
            {payload.recommended_actions.map((item) => (
              <div
                key={item.code}
                className="list-card"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(item.target_url || '/corrective-actions')}
              >
                <div className="list-card-title">{item.title}</div>
                <div className="list-card-meta">{item.description}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{summary.total || 0}</div>
          <div className="stat-label">Всего пунктов контроля</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#C0392B' }}>{summary.open || 0}</div>
          <div className="stat-label">Открытые / в работе</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#c2410c' }}>{summary.overdue || 0}</div>
          <div className="stat-label">Просроченные</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#7c3aed' }}>{summary.due_soon || 0}</div>
          <div className="stat-label">Срок ≤ 7 дней</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#2563eb' }}>{summary.verification || 0}</div>
          <div className="stat-label">На верификации</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#16a34a' }}>{summary.closed_on_time || 0}</div>
          <div className="stat-label">Закрыто в срок</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#dc2626' }}>{summary.closed_late || 0}</div>
          <div className="stat-label">Закрыто с просрочкой</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="filters-grid" style={{ gridTemplateColumns: '2fr 1fr 1fr 1fr 1fr auto auto' }}>
            <div className="form-group">
              <label className="form-label">Поиск</label>
              <input
                className="form-control"
                placeholder="Аудит, описание, ответственный..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Источник</label>
              <select className="form-control" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                <option value="all">Все</option>
                <option value="issue">Замечания</option>
                <option value="franchise">Франчайзи</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Статус</label>
              <select className="form-control" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">Все</option>
                <option value="open">Открыто</option>
                <option value="in_progress">В работе</option>
                <option value="on_verification">На верификации</option>
                <option value="overdue">Просрочено</option>
                <option value="closed">Закрыто</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Класс</label>
              <select className="form-control" value={classificationFilter} onChange={(e) => setClassificationFilter(e.target.value)}>
                <option value="all">Все</option>
                <option value="SIGNIFICANT">SIGNIFICANT</option>
                <option value="MINOR">MINOR</option>
                <option value="RECOMMENDATION">RECOMMENDATION</option>
                <option value="КН">КН</option>
                <option value="ЗН">ЗН</option>
                <option value="НН">НН</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Ответственный</label>
              <select className="form-control" value={ownerFilter} onChange={(e) => setOwnerFilter(e.target.value)}>
                <option value="all">Все</option>
                {ownerOptions.map((owner) => (
                  <option key={owner} value={owner}>{owner}</option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <label className="checkbox-row">
                <input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} />
                Только просроченные
              </label>
            </div>

            <div className="form-group" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <label className="checkbox-row">
                <input type="checkbox" checked={onlyVerification} onChange={(e) => setOnlyVerification(e.target.checked)} />
                Только верификация
              </label>
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <ListChecks size={18} style={{ marginRight: 8 }} />
              Источники
            </div>
          </div>
          <div className="card-body">
            <MiniBarList items={filteredSourceBars.length ? filteredSourceBars : charts.source_bars} emptyText="Нет данных по источникам" />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <UserRound size={18} style={{ marginRight: 8 }} />
              Ответственные
            </div>
          </div>
          <div className="card-body">
            <MiniBarList items={filteredOwnerBars.length ? filteredOwnerBars : charts.owner_bars} emptyText="Нет распределения по ответственным" />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <Filter size={18} style={{ marginRight: 8 }} />
              Классификация
            </div>
          </div>
          <div className="card-body">
            <MiniBarList items={filteredClassBars.length ? filteredClassBars : charts.classification_bars} emptyText="Нет данных по классам" />
          </div>
        </div>
      </div>

      <div className="dashboard-grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <AlertTriangle size={18} style={{ marginRight: 8 }} />
              Просроченные пункты
            </div>
          </div>
          <div className="card-body">
            <AttentionList items={attention.overdue} onOpen={openRow} emptyText="Нет просроченных пунктов" />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <ShieldAlert size={18} style={{ marginRight: 8 }} />
              На верификации
            </div>
          </div>
          <div className="card-body">
            <AttentionList items={attention.verification} onOpen={openRow} emptyText="Нет пунктов на верификации" />
          </div>
        </div>
      </div>

      <div className="dashboard-grid" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <ShieldCheck size={18} style={{ marginRight: 8 }} />
              Блокировки закрытия ААС
            </div>
          </div>
          <div className="card-body">
            <AttentionList items={attention.blocked_closure} onOpen={openRow} emptyText="Нет блокировок закрытия" />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <AlertTriangle size={18} style={{ marginRight: 8 }} />
              Эскалация
            </div>
          </div>
          <div className="card-body">
            <AttentionList items={attention.escalation} onOpen={openRow} emptyText="Нет пунктов в эскалации" />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Единый реестр</div>
        </div>
        <div className="card-body table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Источник</th>
                <th>Аудит</th>
                <th>Пункт / замечание</th>
                <th>Ответственный</th>
                <th>Срок</th>
                <th>Статус</th>
                <th>Верификация</th>
                <th>Эскалация</th>
                <th>Контур</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length ? (
                filtered.map((row) => {
                  const statusMeta = STATUS_META[row.status] || { label: row.status || '—', cls: 'badge-gray' };
                  return (
                    <tr key={row.id}>
                      <td>
                        <span className={`badge ${SOURCE_META[row.source]?.cls || 'badge-gray'}`}>
                          {SOURCE_META[row.source]?.label || row.source}
                        </span>
                      </td>
                      <td>{row.audit_title}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{row.title}</div>
                        {row.classification ? (
                          <div style={{ color: '#667085', fontSize: 12 }}>{row.classification}</div>
                        ) : null}
                      </td>
                      <td>{row.responsible}</td>
                      <td>{fmtDate(row.due_date)}</td>
                      <td>
                        <span className={`badge ${statusMeta.cls}`}>{statusMeta.label}</span>
                        {row.overdue ? (
                          <div style={{ color: '#c2410c', fontSize: 12, marginTop: 4 }}>Просрочено</div>
                        ) : null}
                        {row.due_soon && !row.overdue ? (
                          <div style={{ color: '#7c3aed', fontSize: 12, marginTop: 4 }}>≤ 7 дней</div>
                        ) : null}
                      </td>
                      <td>{row.verification_result || '—'}</td>
                      <td>{ESCALATION_LABELS[row.escalation_stage] || row.escalation_stage || '—'}</td>
                      <td>{row.procedure_label || '—'}</td>
                      <td>
                        <button className="btn btn-outline btn-sm" onClick={() => openRow(row)}>
                          Открыть
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10}>Нет записей по выбранным фильтрам.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}