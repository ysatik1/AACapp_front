import React, { useState, useEffect } from 'react';
import { auditsApi, templatesApi, usersApi } from '../../api';
import { X } from 'lucide-react';

export default function CreateAuditModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '', template_id: '', auditor_id: '', customer_id: '', scheduled_date: '' });
  const [templates, setTemplates] = useState([]);
  const [auditors, setAuditors] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  useEffect(() => {
    Promise.all([
      templatesApi.list('published'),
      usersApi.auditors(),
      usersApi.customers()
    ]).then(([t, a, c]) => {
      setTemplates(t.data);
      setAuditors(a.data);
      setCustomers(c.data);
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.template_id || !form.auditor_id) {
      setError('Выберите шаблон и аудитора');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await auditsApi.create({
        ...form,
        template_id: parseInt(form.template_id),
        auditor_id: parseInt(form.auditor_id),
        customer_id: form.customer_id ? parseInt(form.customer_id) : null,
      });
      onCreated();
    } catch (err) {
      setError(err.response?.data?.detail || 'Ошибка создания аудита');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">Создать аудит</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}
            <div className="form-group">
              <label className="form-label required">Название аудита</label>
              <input className="form-control" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required placeholder="Например: Теплообменник №5" />
            </div>
            <div className="form-group">
              <label className="form-label">Описание</label>
              <textarea className="form-control" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Краткое описание проверки" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Шаблон</label>
                <select className="form-control" value={form.template_id} onChange={e => setForm(p => ({ ...p, template_id: e.target.value }))} required>
                  <option value="">Выберите шаблон...</option>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label required">Аудитор</label>
                <select className="form-control" value={form.auditor_id} onChange={e => setForm(p => ({ ...p, auditor_id: e.target.value }))} required>
                  <option value="">Выберите аудитора...</option>
                  {auditors.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Заказчик</label>
                <select className="form-control" value={form.customer_id} onChange={e => setForm(p => ({ ...p, customer_id: e.target.value }))}>
                  <option value="">Не указан</option>
                  {customers.map(c => <option key={c.id} value={c.id}>{c.full_name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Дата проверки</label>
                <input type="date" className="form-control" value={form.scheduled_date} onChange={e => setForm(p => ({ ...p, scheduled_date: e.target.value }))} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Создание...' : 'Создать аудит'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
