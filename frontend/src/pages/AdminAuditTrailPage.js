import React, { useEffect, useMemo, useState } from 'react';
import api, { getApiErrorMessage } from '../api';

function formatDate(value) {
  if (!value) return '—';
  try { return new Date(value).toLocaleString('ru-RU'); } catch { return value; }
}

function pretty(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value, null, 2);
  return String(value);
}

export default function AdminAuditTrailPage() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('all');
  const [adminOnlyFilter, setAdminOnlyFilter] = useState('all');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!selected) return undefined;
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, [selected]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [rowsRes, summaryRes] = await Promise.all([
        api.get('/admin/audit-trail', { params: { limit: 500 } }),
        api.get('/admin/audit-trail/summary', { params: { days: 30 } }),
      ]);
      setRows(rowsRes.data || []);
      setSummary(summaryRes.data || null);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const entityOptions = useMemo(() => {
    const set = new Set(rows.map(r => r.entity_type).filter(Boolean));
    return ['all', ...Array.from(set).sort()];
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((row) => {
      const hay = [row.action, row.entity_type, row.actor?.full_name, row.actor?.username, JSON.stringify(row.payload || {}), JSON.stringify(row.changed_fields || [])].join(' ').toLowerCase();
      const matchesSearch = !q || hay.includes(q);
      const matchesAdminOnly = adminOnlyFilter === 'all' || (adminOnlyFilter === 'yes' ? row.admin_only : !row.admin_only);
      const matchesEntity = entityType === 'all' || row.entity_type === entityType;
      return matchesSearch && matchesAdminOnly && matchesEntity;
    });
  }, [rows, search, adminOnlyFilter, entityType]);

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Полный audit trail</h1>
          <p>История изменений, diff’ы по полям и общая аналитика по действиям в AAC App.</p>
        </div>
        <button className="btn btn-outline" onClick={load}>Обновить</button>
      </div>

      {summary && (
        <div className="stats-grid" style={{ marginBottom: 16 }}>
          <div className="stat-card"><div className="stat-value">{summary.events_total}</div><div className="stat-label">Событий за 30 дней</div></div>
          <div className="stat-card"><div className="stat-value">{summary.by_entity?.[0]?.name || '—'}</div><div className="stat-label">Самая активная сущность</div></div>
          <div className="stat-card"><div className="stat-value">{summary.by_actor?.[0]?.name || '—'}</div><div className="stat-label">Самый активный пользователь</div></div>
          <div className="stat-card"><div className="stat-value">{summary.changed_fields?.[0]?.name || '—'}</div><div className="stat-label">Самое частое изменённое поле</div></div>
        </div>
      )}

      <div className="card">
        <div className="card-header" style={{ gap: 12, flexWrap: 'wrap' }}>
          <div className="search-bar" style={{ flex: 1, minWidth: 260 }}>
            <input placeholder="Поиск по действию, сущности, пользователю, diff…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <span className="search-bar-icon">🔍</span>
          </div>
          <select className="form-control" style={{ maxWidth: 220 }} value={entityType} onChange={(e) => setEntityType(e.target.value)}>
            {entityOptions.map(v => <option key={v} value={v}>{v === 'all' ? 'Все сущности' : v}</option>)}
          </select>
          <select className="form-control" style={{ maxWidth: 220 }} value={adminOnlyFilter} onChange={(e) => setAdminOnlyFilter(e.target.value)}>
            <option value="all">Все события</option>
            <option value="yes">Только admin-only</option>
            <option value="no">Без admin-only</option>
          </select>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? <div className="empty-state">Загрузка журнала…</div> : error ? <div className="empty-state"><h3>Не удалось загрузить журнал</h3><p>{error}</p></div> : filtered.length === 0 ? <div className="empty-state"><h3>Совпадений нет</h3><p>Попробуй изменить фильтры или строку поиска.</p></div> : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Дата</th><th>Пользователь</th><th>Действие</th><th>Сущность</th><th>Diff</th></tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.id} onClick={() => setSelected(row)} style={{ cursor: 'pointer' }}>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(row.created_at)}</td>
                      <td><div style={{ fontWeight: 600 }}>{row.actor?.full_name || 'Система'}</div><div style={{ fontSize: 12, color: '#777' }}>{row.actor?.username || '—'}</div></td>
                      <td><div style={{ fontWeight: 600 }}>{row.action}</div>{row.admin_only ? <span className="badge badge-red">admin-only</span> : <span className="badge badge-gray">standard</span>}</td>
                      <td><div>{row.entity_type}</div><div style={{ fontSize: 12, color: '#777' }}>ID: {row.entity_id ?? '—'}</div></td>
                      <td>
                        {row.changed_fields?.length ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {row.changed_fields.slice(0, 4).map((f) => <span key={f} className="badge badge-blue">{f}</span>)}
                            {row.changed_fields.length > 4 && <span className="badge badge-gray">+{row.changed_fields.length - 4}</span>}
                          </div>
                        ) : <span style={{ color: '#777' }}>Без diff</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {selected && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setSelected(null)}>
          <div className="modal" style={{ maxWidth: 980 }}>
            <div className="modal-header">
              <div className="modal-title">Событие #{selected.id}</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <div className="card"><div className="card-header"><div className="card-title">Метаданные</div></div><div className="card-body">
                  <div><b>Дата:</b> {formatDate(selected.created_at)}</div>
                  <div><b>Действие:</b> {selected.action}</div>
                  <div><b>Сущность:</b> {selected.entity_type} #{selected.entity_id ?? '—'}</div>
                  <div><b>Пользователь:</b> {selected.actor?.full_name || 'Система'}</div>
                </div></div>
                <div className="card"><div className="card-header"><div className="card-title">Payload</div></div><div className="card-body"><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{pretty(selected.payload)}</pre></div></div>
              </div>
              <div className="card" style={{ marginTop: 16 }}>
                <div className="card-header"><div className="card-title">Diff изменений</div></div>
                <div className="card-body">
                  {!selected.changed_fields?.length ? <div style={{ color: '#777' }}>Для этого события нет diff по полям.</div> : (
                    <div className="table-wrap"><table><thead><tr><th>Поле</th><th>Было</th><th>Стало</th></tr></thead><tbody>
                      {selected.changed_fields.map((field) => (
                        <tr key={field}>
                          <td style={{ fontWeight: 700 }}>{field}</td>
                          <td><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{pretty(selected.old_values?.[field])}</pre></td>
                          <td><pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{pretty(selected.new_values?.[field])}</pre></td>
                        </tr>
                      ))}
                    </tbody></table></div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
