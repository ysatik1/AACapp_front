import React, { useEffect, useState } from 'react';
import { usersApi } from '../api';
import { Plus, Check, X, Users } from 'lucide-react';

const ROLES = { admin: 'Администратор', auditor: 'Аудитор', customer: 'Проверяемый' };

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    if (!showCreate) return undefined;
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, [showCreate]);
  const [form, setForm] = useState({ username: '', email: '', full_name: '', password: '', role: 'auditor', auditor_type: 'staff', specializations: '' });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [usersRes, appsRes] = await Promise.all([usersApi.list(), usersApi.auditorApplications()]);
      setUsers(usersRes.data || []);
      setApplications(appsRes.data || []);
    } catch (e) {
      setError(e?.response?.data?.detail || 'Не удалось загрузить данные');
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      await usersApi.create(form);
      setShowCreate(false);
      setForm({ username: '', email: '', full_name: '', password: '', role: 'auditor' });
      await load();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message || 'Ошибка создания пользователя');
    } finally {
      setCreating(false);
    }
  };

  const approve = async (id) => {
    try {
      await usersApi.approveAuditorApplication(id);
      await load();
    } catch (e) {
      alert(e?.response?.data?.detail || 'Не удалось одобрить заявку');
    }
  };

  const reject = async (id) => {
    const reason = window.prompt('Причина отказа (необязательно):', 'Недостаточно данных для одобрения');
    if (reason === null) return;
    try {
      await usersApi.rejectAuditorApplication(id, { rejection_reason: reason });
      await load();
    } catch (e) {
      alert(e?.response?.data?.detail || 'Не удалось отклонить заявку');
    }
  };

  const roleBadge = (role) => {
    const map = { admin: 'badge-red', auditor: 'badge-blue', customer: 'badge-green' };
    return <span className={`badge ${map[role] || 'badge-gray'}`}>{ROLES[role] || role}</span>;
  };

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header"><h1>Пользователи</h1><p>Управление аккаунтами AAC App и заявками аудиторов</p></div>
        <><button className="btn btn-outline" onClick={() => window.location.href="/auditor-pool"}><Users size={15} /> Пул аудиторов</button><button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={15} /> Добавить пользователя</button></>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {loading ? <div className="loading-center"><div className="spinner" /></div> : (
        <>
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header"><div className="card-title">Заявки на роль аудитора</div></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Кандидат</th><th>Контакты</th><th>Опыт / специализация</th><th>Статус</th><th>Действия</th></tr>
                </thead>
                <tbody>
                  {applications.length === 0 && <tr><td colSpan="5" style={{ padding: 18, color: '#888' }}>Заявок нет</td></tr>}
                  {applications.map(app => (
                    <tr key={app.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{app.full_name}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>@{app.username}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>{app.company_name || 'Без компании'} · {app.job_title || 'Без должности'}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12 }}>{app.email}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>{app.phone || 'Телефон не указан'}</div>
                      </td>
                      <td>
                        <div style={{ fontSize: 12, marginBottom: 4 }}><b>Опыт:</b> {app.experience_years ?? '—'} лет</div>
                        <div style={{ fontSize: 12, marginBottom: 4 }}><b>Спец:</b> {app.specialization || '—'}</div>
                        <div style={{ fontSize: 12, color: '#666' }}>{app.certifications || app.about || 'Без доп. сведений'}</div>
                      </td>
                      <td><span className={`badge ${app.status === 'pending' ? 'badge-yellow' : app.status === 'approved' ? 'badge-green' : 'badge-gray'}`}>{app.status === 'pending' ? 'На рассмотрении' : app.status === 'approved' ? 'Одобрена' : 'Отклонена'}</span></td>
                      <td>
                        {app.status === 'pending' ? (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button className="btn btn-primary btn-sm" onClick={() => approve(app.id)}><Check size={14} /> Одобрить</button>
                            <button className="btn btn-outline btn-sm" onClick={() => reject(app.id)}><X size={14} /> Отклонить</button>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: '#777' }}>{app.status === 'approved' ? 'Учетная запись создана' : (app.rejection_reason || 'Отклонено')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><div className="card-title">Активные пользователи</div></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Имя</th><th>Логин</th><th>Email</th><th>Роль</th><th>Компания</th><th>Статус</th></tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div className="user-avatar" style={{ width: 28, height: 28, fontSize: 11 }}>{u.full_name?.split(' ').map(w => w[0]).slice(0, 2).join('')}</div>
                          <span style={{ fontWeight: 500 }}>{u.full_name}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: '#555' }}>{u.username}</td>
                      <td style={{ fontSize: 12, color: '#555' }}>{u.email}</td>
                      <td>{roleBadge(u.role)}</td>
                      <td style={{ fontSize: 12, color: '#555' }}>{u.company_profile?.company_name || '—'}</td>
                      <td><span className={`badge ${u.is_active ? 'badge-green' : 'badge-gray'}`}>{u.is_active ? 'Активен' : 'Заблокирован'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {showCreate && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-header">
              <div className="modal-title">Новый пользователь</div>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body">
                <div className="form-group"><label className="form-label required">Полное имя</label><input className="form-control" value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} required /></div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label required">Логин</label><input className="form-control" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} required /></div>
                  <div className="form-group"><label className="form-label required">Email</label><input className="form-control" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} required /></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label required">Пароль</label><input className="form-control" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required /></div>
                  <div className="form-group"><label className="form-label">Роль</label>
                    <select className="form-control" value={form.role} onChange={e => setForm(p => ({ ...p, role: e.target.value }))}>
                      {Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                </div>
                {form.role === 'auditor' && (
                  <>
                    <div className="form-row">
                      <div className="form-group">
                        <label className="form-label">Тип аудитора</label>
                        <select className="form-control" value={form.auditor_type} onChange={e => setForm(p => ({ ...p, auditor_type: e.target.value }))}>
                          <option value="staff">Штатный аудитор</option>
                          <option value="contracted">Привлекаемый (внешний)</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Специализации (через запятую)</label>
                      <input className="form-control" value={form.specializations} onChange={e => setForm(p => ({ ...p, specializations: e.target.value }))} placeholder="Напр.: supplier_audit, quality_systems"/>
                      <div style={{ fontSize:11, color:'#888', marginTop:4 }}>После создания аудитор может дополнить профиль в разделе «Пул аудиторов»</div>
                    </div>
                  </>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowCreate(false)}>Отмена</button>
                <button type="submit" className="btn btn-primary" disabled={creating}>{creating ? 'Создание...' : 'Создать'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
