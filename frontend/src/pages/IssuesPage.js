import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { issuesApi, usersApi, opsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import { Edit2, Trash2, AlertTriangle, X } from 'lucide-react';

const STATUS_OPTIONS = [
  ['all', 'Все статусы'],
  ['open', 'Открытые'],
  ['in_progress', 'В работе'],
  ['resolved', 'Решённые'],
  ['closed', 'Закрытые'],
];

const PRIORITY_OPTIONS = [
  ['all', 'Все классификации'],
  ['significant', 'Значительное'],
  ['minor', 'Незначительное'],
  ['recommendation', 'Рекомендация аудитора'],
  ['critical', 'Критический'],
  ['high', 'Высокий'],
  ['medium', 'Средний'],
  ['low', 'Низкий'],
];

const STATUS_META = {
  open: { label: 'Открыто', cls: 'badge-red' },
  in_progress: { label: 'В работе', cls: 'badge-blue' },
  resolved: { label: 'Решено', cls: 'badge-green' },
  closed: { label: 'Закрыто', cls: 'badge-gray' },
};

function formatDate(dt) {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleDateString('ru-RU');
  } catch {
    return dt;
  }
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

function IssueModal({ issue, users, onClose, onSave }) {
  const [form, setForm] = useState({
    title: issue?.title || '',
    description: issue?.description || '',
    priority: issue?.priority || 'medium',
    status: issue?.status || 'open',
    assigned_to: issue?.assignee?.id || '',
    due_date: issue?.due_date ? String(issue.due_date).slice(0, 10) : '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return alert('Укажи название замечания');
    setSaving(true);
    try {
      await onSave({
        title: form.title.trim(),
        description: form.description,
        priority: form.priority,
        status: form.status,
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        due_date: form.due_date || null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title">Редактирование замечания</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label required">Название</label>
              <input className="form-control" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Описание</label>
              <textarea className="form-control" rows={4} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Классификация</label>
                <select className="form-control" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                  <option value="significant">Значительное несоответствие</option>
                  <option value="minor">Незначительное несоответствие</option>
                  <option value="recommendation">Личная рекомендация аудитора</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Статус</label>
                <select className="form-control" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="open">Открыто</option>
                  <option value="in_progress">В работе</option>
                  <option value="resolved">Решено</option>
                  <option value="closed">Закрыто</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Исполнитель</label>
                <select className="form-control" value={form.assigned_to} onChange={e => setForm({ ...form, assigned_to: e.target.value })}>
                  <option value="">Не назначен</option>
                  {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Срок</label>
                <input type="date" className="form-control" value={form.due_date} onChange={e => setForm({ ...form, due_date: e.target.value })} />
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Сохраняю…' : 'Сохранить'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function IssuesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [issues, setIssues] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || 'all');
  const [onlyOverdue, setOnlyOverdue] = useState(searchParams.get('overdue') === '1');
  const [onlyDueSoon, setOnlyDueSoon] = useState(searchParams.get('due_soon') === '1');
  const [assigneeFilter, setAssigneeFilter] = useState(searchParams.get('assignee_id') || 'all');
  const [error, setError] = useState('');
  const [editingIssue, setEditingIssue] = useState(null);

  useEffect(() => setSearch(searchParams.get('search') || ''), [searchParams]);
  useEffect(() => setStatusFilter(searchParams.get('status') || 'all'), [searchParams]);
  useEffect(() => setPriorityFilter(searchParams.get('priority') || 'all'), [searchParams]);
  useEffect(() => setOnlyOverdue(searchParams.get('overdue') === '1'), [searchParams]);
  useEffect(() => setOnlyDueSoon(searchParams.get('due_soon') === '1'), [searchParams]);
  useEffect(() => setAssigneeFilter(searchParams.get('assignee_id') || 'all'), [searchParams]);

  const syncParams = (next = {}) => {
    const params = new URLSearchParams(searchParams);
    Object.entries(next).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === 'all' || value === false) params.delete(key);
      else params.set(key, String(value));
    });
    setSearchParams(params);
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [issuesRes, usersRes] = await Promise.all([
        issuesApi.list(),
        user?.role === 'admin' || user?.role === 'auditor' ? usersApi.auditors() : Promise.resolve({ data: [] }),
      ]);
      setIssues(issuesRes.data || []);
      setUsers(usersRes.data || []);
    } catch (e) {
      console.error(e);
      setError(getApiErrorMessage(e));
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const now = new Date();
    const in7days = new Date();
    in7days.setDate(in7days.getDate() + 7);
    return issues.filter(issue => {
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || (issue.title || '').toLowerCase().includes(q) || (issue.description || '').toLowerCase().includes(q) || String(issue.audit_id).includes(q) || (issue.assignee?.full_name || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || issue.status === statusFilter;
      const matchesPriority = priorityFilter === 'all' || issue.priority === priorityFilter;
      const matchesAssignee = assigneeFilter === 'all' || String(issue.assignee?.id || '') === assigneeFilter;
      const dueDate = issue.due_date ? new Date(issue.due_date) : null;
      const isOverdue = dueDate && !['resolved', 'closed'].includes(issue.status) && dueDate < now;
      const isDueSoon = dueDate && !['resolved', 'closed'].includes(issue.status) && dueDate >= now && dueDate <= in7days;
      return matchesSearch && matchesStatus && matchesPriority && matchesAssignee && (!onlyOverdue || isOverdue) && (!onlyDueSoon || isDueSoon);
    });
  }, [issues, priorityFilter, search, statusFilter, assigneeFilter, onlyOverdue, onlyDueSoon]);

  const counts = {
    open: issues.filter(i => i.status === 'open').length,
    in_progress: issues.filter(i => i.status === 'in_progress').length,
    resolved: issues.filter(i => i.status === 'resolved').length,
    closed: issues.filter(i => i.status === 'closed').length,
  };

  const onSaveIssue = async (payload) => {
    try {
      await issuesApi.update(editingIssue.id, payload);
      setEditingIssue(null);
      await load();
    } catch (e) {
      console.error(e);
      alert(getApiErrorMessage(e));
    }
  };

  const onDeleteIssue = async (issue) => {
    if (!window.confirm(`Удалить замечание «${issue.title}»?`)) return;
    try {
      await issuesApi.delete(issue.id);
      await load();
    } catch (e) {
      console.error(e);
      alert(getApiErrorMessage(e));
    }
  };


  const onExport = async () => {
    try {
      const res = await opsApi.issuesXlsx();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'corrective_actions.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Замечания</h1>
          <p>Единый реестр проблем, сроков и исполнителей по всем аудитам.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline" onClick={() => navigate('/corrective-actions')}>Мониторинг</button>
          {(user?.role === 'admin' || user?.role === 'auditor') && <button className="btn btn-primary" onClick={onExport}>Экспорт XLSX</button>}
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value" style={{ color: '#C0392B' }}>{counts.open}</div><div className="stat-label">Открытые</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#1d4ed8' }}>{counts.in_progress}</div><div className="stat-label">В работе</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#16a34a' }}>{counts.resolved}</div><div className="stat-label">Решённые</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#6b7280' }}>{counts.closed}</div><div className="stat-label">Закрытые</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <div className="filter-bar">
            <div className="search-bar" style={{ flex: 1, minWidth: 240 }}>
              <input
                placeholder="Поиск по названию, описанию, исполнителю, ID аудита…"
                value={search}
                onChange={e => { const v = e.target.value; setSearch(v); syncParams({ search: v }); }}
              />
              <span className="search-bar-icon">🔍</span>
            </div>
            <select className="form-control" style={{ width: 180 }} value={statusFilter} onChange={e => { setStatusFilter(e.target.value); syncParams({ status: e.target.value }); }}>
              {STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <select className="form-control" style={{ width: 180 }} value={priorityFilter} onChange={e => { setPriorityFilter(e.target.value); syncParams({ priority: e.target.value }); }}>
              {PRIORITY_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
            <select className="form-control" style={{ width: 220 }} value={assigneeFilter} onChange={e => { setAssigneeFilter(e.target.value); syncParams({ assignee_id: e.target.value }); }}>
              <option value="all">Все исполнители</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={onlyOverdue} onChange={e => { setOnlyOverdue(e.target.checked); if (e.target.checked) setOnlyDueSoon(false); syncParams({ overdue: e.target.checked ? '1' : '', due_soon: '' }); }} />
              Только просроченные
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input type="checkbox" checked={onlyDueSoon} onChange={e => { setOnlyDueSoon(e.target.checked); if (e.target.checked) setOnlyOverdue(false); syncParams({ due_soon: e.target.checked ? '1' : '', overdue: '' }); }} />
              Срок ≤ 7 дней
            </label>
          </div>
          {(search || statusFilter !== 'all' || priorityFilter !== 'all' || assigneeFilter !== 'all' || onlyOverdue || onlyDueSoon) && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              {search && <ActiveFilterChip label={`Поиск: ${search}`} onRemove={() => syncParams({ search: '' })} />}
              {statusFilter !== 'all' && <ActiveFilterChip label={`Статус: ${STATUS_META[statusFilter]?.label || statusFilter}`} onRemove={() => syncParams({ status: '' })} />}
              {priorityFilter !== 'all' && <ActiveFilterChip label={`Приоритет: ${priorityFilter}`} onRemove={() => syncParams({ priority: '' })} />}
              {assigneeFilter !== 'all' && <ActiveFilterChip label={`Исполнитель: ${users.find((u) => String(u.id) === assigneeFilter)?.full_name || assigneeFilter}`} onRemove={() => syncParams({ assignee_id: '' })} />}
              {onlyOverdue && <ActiveFilterChip label="Только просроченные" onRemove={() => syncParams({ overdue: '' })} />}
              {onlyDueSoon && <ActiveFilterChip label="Срок ≤ 7 дней" onRemove={() => syncParams({ due_soon: '' })} />}
              <button className="btn btn-outline btn-sm" onClick={() => setSearchParams({})}>Сбросить все фильтры</button>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Список замечаний</div>
          <div style={{ fontSize: 12, color: '#666' }}>Показано: {filtered.length}</div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="empty-state">Загрузка…</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <AlertTriangle size={36} color="#ddd" />
              <div style={{ marginTop: 8 }}>По текущим фильтрам замечания не найдены.</div>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Замечание</th>
                    <th>Аудит</th>
                    <th>Приоритет</th>
                    <th>Статус</th>
                    <th>Исполнитель</th>
                    <th>Срок</th>
                    <th style={{ width: 120 }}>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(issue => {
                    const st = STATUS_META[issue.status] || { label: issue.status, cls: 'badge-gray' };
                    const prCls = issue.priority === 'critical' || issue.priority === 'high' ? 'badge-red' : issue.priority === 'medium' ? 'badge-orange' : 'badge-gray';
                    const overdue = issue.due_date && !['resolved', 'closed'].includes(issue.status) && new Date(issue.due_date) < new Date();
                    return (
                      <tr key={issue.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{issue.title}</div>
                          {issue.description && <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{issue.description.slice(0, 90)}</div>}
                        </td>
                        <td>
                          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/audits/${issue.audit_id}`)}>
                            #{issue.audit_id}
                          </button>
                        </td>
                        <td><span className={`badge ${prCls}`}>{issue.priority}</span></td>
                        <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                        <td style={{ fontSize: 12 }}>{issue.assignee?.full_name || '—'}</td>
                        <td>
                          <div style={{ fontSize: 12, color: overdue ? '#C0392B' : '#555', fontWeight: overdue ? 600 : 400 }}>{formatDate(issue.due_date)}</div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-outline btn-sm" onClick={() => setEditingIssue(issue)}>
                              <Edit2 size={13} />
                            </button>
                            <button className="btn btn-danger btn-sm" onClick={() => onDeleteIssue(issue)}>
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editingIssue && <IssueModal issue={editingIssue} users={users} onClose={() => setEditingIssue(null)} onSave={onSaveIssue} />}
    </div>
  );
}
