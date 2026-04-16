
import React, { useEffect, useState } from 'react';
import { franchiseNotificationsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import { hasRole } from '../utils/permissions';

function saveBlob(response, filename) {
  const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/octet-stream' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export default function FranchiseNotificationsPage() {
  const { user } = useAuth();
  const canResolve = hasRole(user, ['admin', 'auditor']);
  const [rows, setRows] = useState([]);
  const [filters, setFilters] = useState({ q: '', severity: '', status: 'open', category: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await franchiseNotificationsApi.list(filters);
      setRows(res.data || []);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Центр уведомлений франчайзингового контура</h1>
          <p>Журнал событий: акт отправлен, срок возражений истекает, предписание просрочено, требуется верификация, аудит закрыт.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={load}>{loading ? 'Обновляю…' : 'Обновить'}</button>
          <button className="btn btn-outline" onClick={async () => saveBlob(await franchiseNotificationsApi.exportXlsx(), 'franchise_notifications.xlsx')}>Excel</button>
        </div>
      </div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'grid', gap: 12 }}>
          <div className="form-row">
            <input className="input" placeholder="Поиск по заголовку, сообщению, категории" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
            <select className="form-control" value={filters.severity} onChange={(e) => setFilters({ ...filters, severity: e.target.value })}>
              <option value="">Все приоритеты</option><option value="high">Высокий</option><option value="medium">Средний</option><option value="info">Инфо</option>
            </select>
            <select className="form-control" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="">Все статусы</option><option value="open">Открытые</option><option value="resolved">Решённые</option>
            </select>
            <button className="btn btn-primary" onClick={load}>Применить</button>
          </div>
          {error ? <div className="alert alert-error">{error}</div> : null}
        </div>
      </div>
      <div className="card">
        <div className="card-header"><div className="card-title">События</div></div>
        <div className="card-body table-wrap">
          <table>
            <thead><tr><th>Приоритет</th><th>Категория</th><th>Событие</th><th>Аудит</th><th>Срок</th><th>Статус</th><th></th></tr></thead>
            <tbody>
              {rows.length ? rows.map((r) => (
                <tr key={r.id}>
                  <td><span className={`badge ${r.severity === 'high' ? 'badge-red' : r.severity === 'medium' ? 'badge-blue' : 'badge-gray'}`}>{r.severity}</span></td>
                  <td>{r.category}</td>
                  <td><div style={{ fontWeight: 600 }}>{r.title}</div><div style={{ fontSize: 12, color: '#666' }}>{r.message || '—'}</div></td>
                  <td>{r.audit?.title || '—'}</td>
                  <td>{r.due_at ? new Date(r.due_at).toLocaleString('ru-RU') : '—'}</td>
                  <td>{r.status}</td>
                  <td>{canResolve && r.status !== 'resolved' ? <button className="btn btn-outline btn-sm" onClick={async()=>{try{await franchiseNotificationsApi.resolve(r.id); await load();}catch(e){setError(getApiErrorMessage(e));}}}>Закрыть</button> : null}</td>
                </tr>
              )) : <tr><td colSpan={7}>{loading ? 'Загрузка…' : 'Событий пока нет.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
