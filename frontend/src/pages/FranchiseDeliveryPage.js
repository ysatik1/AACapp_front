import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MailCheck, RefreshCcw, Send, Sparkles } from 'lucide-react';
import { auditsApi, franchiseDeliveryApi, getApiErrorMessage } from '../api';

function saveBlob(response, filename) {
  const blob = new Blob([response.data], { type: response.headers['content-type'] || 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

function fmt(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return withTime ? date.toLocaleString('ru-RU') : date.toLocaleDateString('ru-RU');
}

function isConfirmed(item) {
  return Boolean(item?.confirmed_at) || /confirmed|received/i.test(String(item?.delivery_status || item?.status || ''));
}

export default function FranchiseDeliveryPage() {
  const [audits, setAudits] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [form, setForm] = useState({
    audit_id: '',
    document_type: 'act',
    document_id: '',
    delivery_channel: 'email',
    sent_to_name: '',
    sent_to_email: '',
    sent_at: '',
    delivery_status: 'sent',
    confirmed_at: '',
    confirm_method: 'email',
    signer_name: '',
    comment: '',
  });

  const load = async () => {
    try {
      const [a, i] = await Promise.all([auditsApi.list(), franchiseDeliveryApi.list()]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setItems(Array.isArray(i.data) ? i.data : []);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => { load(); }, []);

  const stats = useMemo(() => ({
    total: items.length,
    pending: items.filter((item) => !isConfirmed(item)).length,
    confirmed: items.filter((item) => isConfirmed(item)).length,
    resent: items.filter((item) => Number(item.resent_count || 0) > 0).length,
  }), [items]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await franchiseDeliveryApi.create({
        ...form,
        audit_id: Number(form.audit_id),
        document_id: form.document_id ? Number(form.document_id) : null,
      });
      setForm({
        audit_id: '',
        document_type: 'act',
        document_id: '',
        delivery_channel: 'email',
        sent_to_name: '',
        sent_to_email: '',
        sent_at: '',
        delivery_status: 'sent',
        confirmed_at: '',
        confirm_method: 'email',
        signer_name: '',
        comment: '',
      });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const doAction = async (key, action) => {
    setBusyKey(key);
    setError('');
    try {
      await action();
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div>
      <div className="page-header hero-header">
        <div>
          <div className="page-eyebrow"><Sparkles size={14} /> Delivery & acknowledgment</div>
          <h1>Подтверждения получения документов</h1>
          <p>
            Единый центр отправки актов и предписаний: видно, кто уже подтвердил получение,
            кому нужно напомнить, и где документооборот ещё блокирует закрытие аудита.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={load}>Обновить</button>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="wow-stats-grid" style={{ marginBottom: 18 }}>
        <div className="wow-stat-card">
          <div className="wow-stat-icon calm"><Send size={18} /></div>
          <div className="wow-stat-value">{stats.total}</div>
          <div className="wow-stat-label">Всего карточек delivery</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon warm"><MailCheck size={18} /></div>
          <div className="wow-stat-value">{stats.pending}</div>
          <div className="wow-stat-label">Ждут подтверждения</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon ok"><CheckCircle2 size={18} /></div>
          <div className="wow-stat-value">{stats.confirmed}</div>
          <div className="wow-stat-label">Подтверждено</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon danger"><RefreshCcw size={18} /></div>
          <div className="wow-stat-value">{stats.resent}</div>
          <div className="wow-stat-label">Была повторная отправка</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-header"><div className="card-title">Новая отправка</div></div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Аудит</label>
                <select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value })} required>
                  <option value="">Выберите аудит</option>
                  {audits.map((audit) => <option key={audit.id} value={audit.id}>{audit.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Тип документа</label>
                <select className="form-control" value={form.document_type} onChange={(e) => setForm({ ...form, document_type: e.target.value })}>
                  <option value="act">Акт</option>
                  <option value="prescription">Предписание</option>
                  <option value="program">Программа</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">ID документа</label>
                <input type="number" className="form-control" value={form.document_id} onChange={(e) => setForm({ ...form, document_id: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Канал</label>
                <input className="form-control" value={form.delivery_channel} onChange={(e) => setForm({ ...form, delivery_channel: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Получатель</label>
                <input className="form-control" value={form.sent_to_name} onChange={(e) => setForm({ ...form, sent_to_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input className="form-control" value={form.sent_to_email} onChange={(e) => setForm({ ...form, sent_to_email: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Отправлено</label>
                <input type="date" className="form-control" value={form.sent_at} onChange={(e) => setForm({ ...form, sent_at: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Подтверждено</label>
                <input type="date" className="form-control" value={form.confirmed_at} onChange={(e) => setForm({ ...form, confirmed_at: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Способ подтверждения</label>
                <input className="form-control" value={form.confirm_method} onChange={(e) => setForm({ ...form, confirm_method: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Комментарий</label>
              <textarea className="form-control" rows={3} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary">Сохранить</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card card-premium-table">
        <div className="card-header"><div className="card-title">Реестр отправок</div></div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr><th>Аудит</th><th>Документ</th><th>Получатель</th><th>Срок подтверждения</th><th>Статус</th><th></th></tr>
            </thead>
            <tbody>
              {items.length ? items.map((item) => {
                const confirmed = isConfirmed(item);
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.audit?.title || '—'}</div>
                      <div className="muted-inline">{item.delivery_channel || 'канал не указан'}</div>
                    </td>
                    <td>{item.document_type} #{item.document_id || item.id}</td>
                    <td>
                      <div>{item.sent_to_name || '—'}</div>
                      <div className="muted-inline">{item.sent_to_email || 'без email'}</div>
                    </td>
                    <td>
                      <div>{fmt(item.confirmation_due_at)}</div>
                      <div className="muted-inline">Отправлено: {fmt(item.sent_at || item.created_at, true)}</div>
                    </td>
                    <td>
                      <span className={`status-badge status-${confirmed ? 'closed' : 'open'}`}>
                        {confirmed ? 'Подтверждено' : (item.delivery_status || 'sent')}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={async () => {
                          try {
                            const r = await franchiseDeliveryApi.pdf(item.id);
                            saveBlob(r, `franchise_delivery_${item.id}.pdf`);
                          } catch (e) {
                            setError(getApiErrorMessage(e));
                          }
                        }}>PDF</button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={busyKey === `resend-${item.id}`}
                          onClick={() => doAction(`resend-${item.id}`, () => franchiseDeliveryApi.resend(item.id, { comment: 'Повторная отправка из delivery page' }))}
                        >
                          {busyKey === `resend-${item.id}` ? 'Отправляем…' : 'Повторить'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={confirmed || busyKey === `confirm-${item.id}`}
                          onClick={() => doAction(`confirm-${item.id}`, () => franchiseDeliveryApi.confirm(item.id, { confirm_method: 'ui', signer_name: item.sent_to_name || 'Подтверждено из UI' }))}
                        >
                          {confirmed ? 'Подтверждено' : busyKey === `confirm-${item.id}` ? 'Фиксируем…' : 'Подтвердить'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }) : <tr><td colSpan={6}>Пока нет записей.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
