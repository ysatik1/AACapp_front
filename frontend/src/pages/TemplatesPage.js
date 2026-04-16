import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { templatesApi } from '../api';
import { Plus, FileText, Edit2, Trash2, Send } from 'lucide-react';

const formatDateDMY = (dt) => {
  if (!dt) return '—';
  try {
    const d = new Date(dt);
    return `${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`;
  } catch { return dt; }
};

const STATUS = {
  draft:     { label: 'Черновик', cls: 'badge-gray' },
  published: { label: 'Опубликован', cls: 'badge-red' },
};

export default function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const res = await templatesApi.list();
      setTemplates(res.data);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Удалить шаблон?')) return;
    await templatesApi.delete(id);
    load();
  };

  const handlePublish = async (id, e) => {
    e.stopPropagation();
    await templatesApi.publish(id);
    load();
  };

  const filtered = templates.filter(t => {
    const q = search.toLowerCase();
    const matchSearch = !q || t.name.toLowerCase().includes(q) || t.client?.toLowerCase().includes(q) || t.audit_type?.toLowerCase().includes(q);
    const matchStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const counts = {
    all: templates.length,
    draft: templates.filter(t => t.status === 'draft').length,
    published: templates.filter(t => t.status === 'published').length,
  };

  const formatDate = formatDateDMY;

  return (
    <div>
      <div className="page-header-row">
        <div className="page-header">
          <h1>Шаблоны аудитов</h1>
          <p>Управление шаблонами чек-листов для различных типов аудитов</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/templates/new')}>
          <Plus size={15} /> Создать новый шаблон
        </button>
      </div>

      {/* Filter bar */}
      <div className="filter-bar">
        <div className="search-bar" style={{ flex: '1', maxWidth: '400px' }}>
          <input placeholder="Поиск по названию, клиенту или типу аудита..." value={search} onChange={e => setSearch(e.target.value)} />
          <span className="search-bar-icon">🔍</span>
        </div>
        <div className="tabs">
          {[['all', `Все (${counts.all})`], ['draft', `Черновики (${counts.draft})`], ['published', `Опубликованные (${counts.published})`]].map(([val, label]) => (
            <button key={val} className={`tab-btn${statusFilter === val ? ' active' : ''}`} onClick={() => setStatusFilter(val)}>{label}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="loading-center"><div className="spinner" /></div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Название шаблона</th>
                  <th>Клиент</th>
                  <th>Тип аудита</th>
                  <th>Язык</th>
                  <th>Статус</th>
                  <th>Версия</th>
                  <th>Последнее изменение</th>
                  <th>Автор</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={9} style={{ textAlign: 'center', padding: '32px', color: '#888' }}>Шаблоны не найдены</td></tr>
                ) : filtered.map(t => {
                  const s = STATUS[t.status] || STATUS.draft;
                  return (
                    <tr key={t.id} onClick={() => navigate(`/templates/${t.id}`)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <FileText size={14} color="#888" />
                          <span style={{ fontWeight: '500' }}>{t.name}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: '12px' }}>{t.client || '—'}</td>
                      <td style={{ fontSize: '12px', maxWidth: '200px' }}>
                        <span title={t.audit_type}>{t.audit_type?.slice(0, 30)}{t.audit_type?.length > 30 ? '...' : ''}</span>
                      </td>
                      <td><span className="badge badge-gray">{t.language}</span></td>
                      <td><span className={`badge ${s.cls}`}>{s.label}</span></td>
                      <td style={{ fontSize: '12px', fontWeight: '500' }}>{t.version}</td>
                      <td style={{ fontSize: '12px', color: '#666' }}>📅 {formatDate(t.updated_at)}</td>
                      <td style={{ fontSize: '12px', color: '#666' }}>👤 {t.author_name}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '4px' }} onClick={e => e.stopPropagation()}>
                          <button className="btn btn-ghost btn-sm" title="Редактировать" onClick={() => navigate(`/templates/${t.id}`)}>
                            <Edit2 size={13} />
                          </button>
                          {t.status === 'draft' && (
                            <button className="btn btn-ghost btn-sm" title="Опубликовать" onClick={e => handlePublish(t.id, e)}>
                              <Send size={13} />
                            </button>
                          )}
                          <button className="btn btn-ghost btn-sm" title="Удалить" onClick={e => handleDelete(t.id, e)} style={{ color: '#C0392B' }}>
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
        </div>
      )}
    </div>
  );
}
