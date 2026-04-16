import React, { useEffect, useMemo, useState } from 'react';
import { outgoingEmailsApi, getApiErrorMessage } from '../api';

const STATUS_LABELS = {
  queued: 'В очереди',
  sent: 'Отправлено',
  failed: 'Ошибка',
};

export default function OutgoingEmailsPage() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (nextStatus = status) => {
    setLoading(true);
    setError('');
    try {
      const res = await outgoingEmailsApi.list(nextStatus || undefined);
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(''); }, []);

  const stats = useMemo(() => ({
    total: items.length,
    queued: items.filter(x => x.status === 'queued').length,
    sent: items.filter(x => x.status === 'sent').length,
    failed: items.filter(x => x.status === 'failed').length,
  }), [items]);

  const markSent = async (id) => {
    try {
      await outgoingEmailsApi.markSent(id);
      load(status);
    } catch (e) {
      alert(getApiErrorMessage(e));
    }
  };

  const markFailed = async (id) => {
    const reason = window.prompt('Укажи причину ошибки отправки', 'SMTP недоступен') || 'Ошибка отправки';
    try {
      await outgoingEmailsApi.markFailed(id, reason);
      load(status);
    } catch (e) {
      alert(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Исходящие уведомления</h1>
        <p>Очередь отправки заявок, программ аудита и отчётов. Здесь можно показать маршрут направления документов объекту и заказчику.</p>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="card"><div className="card-body"><div style={{ fontSize: 12, color: '#666' }}>Всего</div><div style={{ fontSize: 22, fontWeight: 700 }}>{stats.total}</div></div></div>
        <div className="card"><div className="card-body"><div style={{ fontSize: 12, color: '#666' }}>В очереди</div><div style={{ fontSize: 22, fontWeight: 700 }}>{stats.queued}</div></div></div>
        <div className="card"><div className="card-body"><div style={{ fontSize: 12, color: '#666' }}>Отправлено</div><div style={{ fontSize: 22, fontWeight: 700 }}>{stats.sent}</div></div></div>
        <div className="card"><div className="card-body"><div style={{ fontSize: 12, color: '#666' }}>С ошибкой</div><div style={{ fontSize: 22, fontWeight: 700 }}>{stats.failed}</div></div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 12, alignItems: 'end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ minWidth: 220, marginBottom: 0 }}>
            <label className="form-label">Статус</label>
            <select className="form-control" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Все</option>
              <option value="queued">В очереди</option>
              <option value="sent">Отправлено</option>
              <option value="failed">Ошибка</option>
            </select>
          </div>
          <button className="btn btn-primary" onClick={() => load(status)}>Обновить</button>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Журнал отправок</div></div>
        <div className="card-body">
          {loading ? <div>Загрузка...</div> : items.length === 0 ? <div className="empty-state">Писем пока нет</div> : (
            <div style={{ display: 'grid', gap: 12 }}>
              {items.map((item) => (
                <div key={item.id} style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{item.subject}</div>
                      <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>{item.to_email} · {item.entity_type} #{item.entity_id || '—'}</div>
                    </div>
                    <span className={`badge ${item.status === 'sent' ? 'badge-green' : item.status === 'failed' ? 'badge-red' : 'badge-blue'}`}>{STATUS_LABELS[item.status] || item.status}</span>
                  </div>
                  <div style={{ marginTop: 10, color: '#374151', whiteSpace: 'pre-wrap' }}>{item.body}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>
                      Создано: {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}
                      {item.sent_at ? ` · Отправлено: ${new Date(item.sent_at).toLocaleString()}` : ''}
                      {item.error ? ` · Ошибка: ${item.error}` : ''}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {item.status !== 'sent' ? <button className="btn btn-outline btn-sm" onClick={() => markSent(item.id)}>Отметить отправленным</button> : null}
                      {item.status !== 'failed' ? <button className="btn btn-danger btn-sm" onClick={() => markFailed(item.id)}>Отметить ошибкой</button> : null}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
