import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MessageCircle, Plus, Search, X } from 'lucide-react';
import { requestsApi, templatesApi, companiesApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import ModalPortal from '../components/common/ModalPortal';

const STATUS_LABELS = {
  new: 'Новая',
  in_review: 'В работе',
  awaiting_customer: 'Ждём клиента',
  approved: 'Согласована',
  rejected: 'Отклонена',
  converted_to_audit: 'Преобразована в аудит',
  converted: 'Преобразована в аудит',
};

const PRIORITY_LABELS = { low: 'Низкий', medium: 'Средний', high: 'Высокий', critical: 'Критический' };

function formatDateShort(dt) {
  if (!dt) return '—';
  try { return new Date(dt).toLocaleDateString('ru-RU'); } catch { return dt; }
}

function ActiveFilterChip({ label, onRemove }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 10px', borderRadius: 999, background: '#f4f4f5', fontSize: 12 }}>
      <span>{label}</span>
      <button type="button" onClick={onRemove} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
        <X size={12} />
      </button>
    </div>
  );
}

function CreateRequestModal({ onClose, onCreated, user }) {
  const [templates, setTemplates] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', description: '', site_name: '', priority: 'medium', target_date: '', template_id: '', request_kind: user?.role === 'customer' ? 'standard' : 'initiative', audited_company_id: '', customer_company_id: '', external_customer_name: '', audited_email: '', site_address: '', send_email: user?.role !== 'customer' });

  useEffect(() => {
    Promise.all([templatesApi.list('published'), companiesApi.list()]).then(([tRes, cRes]) => { setTemplates(tRes.data || []); setCompanies(cRes.data || []); }).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return alert('Укажи тему заявки');
    setSaving(true);
    try {
      await requestsApi.create({
        title: form.title,
        description: form.description,
        site_name: form.site_name,
        priority: form.priority,
        target_date: form.target_date || null,
        template_id: form.template_id ? Number(form.template_id) : null,
        request_kind: form.request_kind,
        audited_company_id: form.audited_company_id ? Number(form.audited_company_id) : null,
        customer_company_id: form.customer_company_id ? Number(form.customer_company_id) : null,
        external_customer_name: form.external_customer_name || null,
        audited_email: form.audited_email || null,
        site_address: form.site_address || null,
        send_email: !!form.send_email,
      });
      onCreated();
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 960 }}>
        <div className="modal-header">
          <div className="modal-title">Новая заявка на аудит</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            {error ? <div className="alert alert-error">{error}</div> : null}
            <div className="form-group">
              <label className="form-label required">Тема заявки</label>
              <input className="form-control" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Площадка / объект</label>
              <input className="form-control" value={form.site_name} onChange={e => setForm({ ...form, site_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Описание</label>
              <textarea className="form-control" rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Приоритет</label>
                <select className="form-control" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                  {Object.entries(PRIORITY_LABELS).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Желаемая дата</label>
                <input type="date" className="form-control" value={form.target_date} onChange={e => setForm({ ...form, target_date: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Вид заявки</label>
                <select className="form-control" value={form.request_kind} onChange={e => setForm({ ...form, request_kind: e.target.value })}>
                  <option value="standard">Стандартная заявка</option>
                  <option value="initiative">Инициатива аудитора</option>
                  <option value="qualification">Квалификационный аудит</option>
                  <option value="supplier_selection">Отбор поставщика</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Предпочтительный шаблон</label>
                <select className="form-control" value={form.template_id} onChange={e => setForm({ ...form, template_id: e.target.value })}>
                  <option value="">Без шаблона</option>
                  {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Компания проверяемого</label><select className="form-control" value={form.audited_company_id} onChange={e => setForm({ ...form, audited_company_id: e.target.value, audited_email: companies.find(c => String(c.id) === e.target.value)?.email || form.audited_email })}><option value="">—</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Компания заказчика</label><select className="form-control" value={form.customer_company_id} onChange={e => setForm({ ...form, customer_company_id: e.target.value })}><option value="">—</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Внешний заказчик</label><input className="form-control" value={form.external_customer_name} onChange={e => setForm({ ...form, external_customer_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Email проверяемого</label><input className="form-control" value={form.audited_email} onChange={e => setForm({ ...form, audited_email: e.target.value })} /></div>
            </div>
            <div className="form-group"><label className="form-label">Адрес площадки</label><input className="form-control" value={form.site_address} onChange={e => setForm({ ...form, site_address: e.target.value })} /></div>
            {user?.role !== 'customer' && <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={!!form.send_email} onChange={e => setForm({ ...form, send_email: e.target.checked })} /> Отправить объекту письмо о заявке на аудит</label>}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Создаю…' : 'Создать заявку'}</button>
          </div>
        </form>
      </div>
    </div>
    </ModalPortal>
  );
}

export default function RequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => setSearch(searchParams.get('search') || ''), [searchParams]);
  useEffect(() => setStatusFilter(searchParams.get('status') || 'all'), [searchParams]);

  const syncParams = (next = {}) => {
    const params = new URLSearchParams(searchParams);
    Object.entries(next).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === 'all') params.delete(key);
      else params.set(key, String(value));
    });
    setSearchParams(params);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await requestsApi.list();
      setRequests(res.data || []);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => requests.filter(req => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || (req.title || '').toLowerCase().includes(q) || (req.site_name || '').toLowerCase().includes(q) || (req.customer?.full_name || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
    return matchesSearch && matchesStatus;
  }), [requests, search, statusFilter]);

  const counts = useMemo(() => ({
    all: requests.length,
    new: requests.filter(r => r.status === 'new').length,
    in_review: requests.filter(r => r.status === 'in_review').length,
    awaiting_customer: requests.filter(r => r.status === 'awaiting_customer').length,
    converted_to_audit: requests.filter(r => r.status === 'converted_to_audit' || r.status === 'converted').length,
  }), [requests]);

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Заявки на аудит</h1>
          <p>Аудируемый создаёт заявку, дальше вы ведёте переписку и при необходимости превращаете её в аудит.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> {user?.role === 'customer' ? 'Подать заявку' : 'Новая заявка'}
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{counts.all}</div><div className="stat-label">Всего</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#C0392B' }}>{counts.new}</div><div className="stat-label">Новые</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#1d4ed8' }}>{counts.in_review}</div><div className="stat-label">В работе</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#a16207' }}>{counts.awaiting_customer}</div><div className="stat-label">Ждут клиента</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#16a34a' }}>{counts.converted_to_audit}</div><div className="stat-label">Преобразованы</div></div>
      </div>

      <div className="filter-bar">
        <div className="search-bar" style={{ flex: '1', maxWidth: '320px' }}>
          <input placeholder="Поиск по теме, объекту, клиенту…" value={search} onChange={e => { const v = e.target.value; setSearch(v); syncParams({ search: v }); }} />
          <Search size={16} className="search-bar-icon" />
        </div>
        <div className="tabs">
          {[['all', 'Все'], ['new', 'Новые'], ['in_review', 'В работе'], ['awaiting_customer', 'Ждут клиента'], ['converted_to_audit', 'Преобразованы']].map(([val, label]) => (
            <button key={val} className={`tab-btn${statusFilter === val ? ' active' : ''}`} onClick={() => { setStatusFilter(val); syncParams({ status: val }); }}>{label}</button>
          ))}
        </div>
      </div>

      {(search || statusFilter !== 'all') && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {search && <ActiveFilterChip label={`Поиск: ${search}`} onRemove={() => syncParams({ search: '' })} />}
          {statusFilter !== 'all' && <ActiveFilterChip label={`Статус: ${STATUS_LABELS[statusFilter] || statusFilter}`} onRemove={() => syncParams({ status: '' })} />}
          <button className="btn btn-outline btn-sm" onClick={() => setSearchParams({})}>Сбросить все фильтры</button>
        </div>
      )}

      <div className="card">
        <div className="card-header"><div className="card-title">Список заявок</div><div style={{ fontSize: 12, color: '#666' }}>Показано: {filtered.length}</div></div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="empty-state">Загрузка…</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <MessageCircle size={36} color="#ddd" />
              <div style={{ marginTop: 8 }}>Заявки не найдены</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Заявка</th>
                    <th>Проверяемый</th>
                    <th>Аудитор</th>
                    <th>Шаблон</th>
                    <th>Срок</th>
                    <th>Статус</th>
                    <th>Сообщения</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(req => (
                    <tr key={req.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/requests/${req.id}`)}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: 13 }}>{req.title}</div>
                        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{req.site_name || req.description?.slice(0, 60) || '—'}</div>
                      </td>
                      <td style={{ fontSize: 12 }}>{req.customer?.full_name || '—'}</td>
                      <td style={{ fontSize: 12 }}>{req.assigned_auditor?.full_name || '—'}</td>
                      <td style={{ fontSize: 12 }}>{req.template?.name || '—'}</td>
                      <td style={{ fontSize: 12 }}>{formatDateShort(req.target_date)}</td>
                      <td><span className="badge badge-blue">{STATUS_LABELS[req.status] || req.status}</span></td>
                      <td style={{ fontSize: 12 }}>{req.messages_count || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showCreate && <CreateRequestModal user={user} onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); load(); }} />}
    </div>
  );
}
