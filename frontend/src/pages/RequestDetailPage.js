import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { requestsApi, templatesApi, usersApi, outgoingEmailsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import { ArrowLeft, Send, ClipboardCheck, Building2 } from 'lucide-react';

const STATUS_OPTIONS = [
  ['new', 'Новая'], ['in_review', 'В работе'], ['awaiting_customer', 'Ждём клиента'], ['approved', 'Согласована'], ['rejected', 'Отклонена'], ['converted_to_audit', 'Преобразована в аудит'],
];
const PRIORITY_OPTIONS = [['low', 'Низкий'], ['medium', 'Средний'], ['high', 'Высокий'], ['critical', 'Критический']];

export default function RequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'admin' || user?.role === 'auditor';
  const [request, setRequest] = useState(null);
  const [users, setUsers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [convertForm, setConvertForm] = useState({ template_id: '', auditor_id: '', scheduled_date: '', title: '', description: '' });

  const load = async () => {
    setLoading(true);
    try {
      const [reqRes, auditorsRes, templatesRes] = await Promise.all([
        requestsApi.get(id),
        isManager ? usersApi.auditors() : Promise.resolve({ data: [] }),
        isManager ? templatesApi.list('published') : Promise.resolve({ data: [] }),
      ]);
      const req = reqRes.data;
      setRequest(req);
      setUsers(auditorsRes.data || []);
      setTemplates(templatesRes.data || []);
      setConvertForm(prev => ({
        ...prev,
        template_id: String(req.template?.id || prev.template_id || ''),
        auditor_id: String(req.assigned_auditor?.id || prev.auditor_id || ''),
        title: req.title,
        description: req.description || '',
      }));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [id]);

  const saveMeta = async (patch) => {
    try { await requestsApi.update(id, patch); await load(); } catch (e) { alert(e?.response?.data?.detail || 'Не удалось обновить заявку'); }
  };
  const sendMessage = async () => {
    if (!message.trim()) return;
    try { await requestsApi.addMessage(id, { text: message }); setMessage(''); await load(); } catch (e) { alert(e?.response?.data?.detail || 'Не удалось отправить сообщение'); }
  };
  const queueRequestEmail = async () => {
    try { await outgoingEmailsApi.queueRequest(id); alert('Заявка поставлена в очередь на отправку объекту аудита.'); } catch (e) { alert(getApiErrorMessage(e)); }
  };
  const convertToAudit = async () => {
    if (!convertForm.template_id) return alert('Укажи шаблон');
    if (!convertForm.auditor_id) return alert('Укажи аудитора');
    try {
      const res = await requestsApi.convertToAudit(id, { template_id: Number(convertForm.template_id), auditor_id: Number(convertForm.auditor_id), scheduled_date: convertForm.scheduled_date || null, title: convertForm.title, description: convertForm.description });
      navigate(`/audits/${res.data.audit_id}`);
    } catch (e) { alert(e?.response?.data?.detail || 'Не удалось создать аудит'); }
  };

  const messageRows = useMemo(() => request?.messages || [], [request]);
  const profile = request?.customer?.company_profile;
  const questionnaireEntries = useMemo(() => Object.entries(profile?.questionnaire_answers || {}).filter(([, v]) => v !== null && v !== ''), [profile]);

  if (loading) return <div className="loading-center"><div className="spinner" /></div>;
  if (!request) return <div className="empty-state">Заявка не найдена</div>;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, marginBottom: 20 }}>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/requests')}><ArrowLeft size={14} /> Назад</button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>{request.title}</h1>
          <p style={{ color: '#666', fontSize: 13, marginTop: 4 }}>{request.description || 'Без описания'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><button className="btn btn-outline btn-sm" onClick={queueRequestEmail}>Направить объекту</button><span className="badge badge-blue">{STATUS_OPTIONS.find(x => x[0] === request.status)?.[1] || request.status}</span></div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <div>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-header"><div className="card-title">Переписка по заявке</div></div>
            <div className="card-body">
              <div style={{ display: 'grid', gap: 10, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
                {messageRows.length === 0 ? <div style={{ color: '#888', fontSize: 13 }}>Сообщений пока нет</div> : messageRows.map(msg => {
                  const own = msg.author?.id === user?.id;
                  return (
                    <div key={msg.id} style={{ display: 'flex', justifyContent: own ? 'flex-end' : 'flex-start' }}>
                      <div style={{ maxWidth: '80%', background: own ? '#fff5f5' : '#f8fafc', border: '1px solid #eee', borderRadius: 12, padding: '10px 12px' }}>
                        <div style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>{msg.author?.full_name || 'Система'} · {msg.author?.role || ''}</div>
                        <div style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                        <div style={{ fontSize: 10, color: '#999', marginTop: 6 }}>{new Date(msg.created_at).toLocaleString('ru-RU')}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <textarea className="form-control" rows={3} value={message} onChange={e => setMessage(e.target.value)} placeholder="Напишите сообщение по заявке…" />
                <button className="btn btn-primary" style={{ alignSelf: 'flex-end' }} onClick={sendMessage}><Send size={14} /> Отправить</button>
              </div>
            </div>
          </div>

          {profile && (
            <div className="card">
              <div className="card-header"><div className="card-title"><Building2 size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />Данные компании аудируемого</div></div>
              <div className="card-body">
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Компания</label><div className="form-control" style={{ background: '#fafafa' }}>{profile.company_name || '—'}</div></div>
                  <div className="form-group"><label className="form-label">Юр. наименование</label><div className="form-control" style={{ background: '#fafafa' }}>{profile.company_legal_name || '—'}</div></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">ИНН / КПП</label><div className="form-control" style={{ background: '#fafafa' }}>{[profile.company_inn, profile.company_kpp].filter(Boolean).join(' / ') || '—'}</div></div>
                  <div className="form-group"><label className="form-label">Представитель</label><div className="form-control" style={{ background: '#fafafa' }}>{request.customer?.full_name || '—'}{profile.representative_title ? `, ${profile.representative_title}` : ''}</div></div>
                </div>
                <div className="form-row">
                  <div className="form-group"><label className="form-label">Телефон</label><div className="form-control" style={{ background: '#fafafa' }}>{profile.phone || '—'}</div></div>
                  <div className="form-group"><label className="form-label">Сайт</label><div className="form-control" style={{ background: '#fafafa' }}>{profile.company_site || '—'}</div></div>
                </div>
                <div className="form-group"><label className="form-label">Адрес</label><div className="form-control" style={{ background: '#fafafa' }}>{profile.company_address || '—'}</div></div>
                <div className="form-group"><label className="form-label">Описание</label><div className="form-control" style={{ background: '#fafafa', minHeight: 80 }}>{profile.company_description || '—'}</div></div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Ответы анкеты</label>
                  <div className="card" style={{ boxShadow: 'none' }}>
                    <div className="table-wrap" style={{ maxHeight: 220, overflowY: 'auto' }}>
                      <table>
                        <thead><tr><th>Код вопроса</th><th>Ответ</th></tr></thead>
                        <tbody>
                          {questionnaireEntries.length === 0 ? <tr><td colSpan="2" style={{ padding: 14, color: '#888' }}>Анкета пока не заполнена</td></tr> : questionnaireEntries.map(([key, value]) => (
                            <tr key={key}><td style={{ fontSize: 12, color: '#666' }}>{key}</td><td>{String(value)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card">
            <div className="card-header"><div className="card-title">Параметры заявки</div></div>
            <div className="card-body">
              <div className="form-group"><label className="form-label">Проверяемый</label><div className="form-control" style={{ background: '#fafafa' }}>{request.customer?.full_name || '—'}</div></div>
              <div className="form-group"><label className="form-label">Объект</label><div className="form-control" style={{ background: '#fafafa' }}>{request.site_name || '—'}</div></div>
              <div className="form-group"><label className="form-label">Приоритет</label>
                {isManager ? (
                  <select className="form-control" value={request.priority} onChange={e => saveMeta({ priority: e.target.value })}>
                    {PRIORITY_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                  </select>
                ) : <div className="form-control" style={{ background: '#fafafa' }}>{PRIORITY_OPTIONS.find(x => x[0] === request.priority)?.[1] || request.priority}</div>}
              </div>
              <div className="form-group"><label className="form-label">Желаемая дата</label><div className="form-control" style={{ background: '#fafafa' }}>{request.target_date ? new Date(request.target_date).toLocaleDateString('ru-RU') : '—'}</div></div>
              {isManager && (
                <>
                  <div className="form-group"><label className="form-label">Статус</label>
                    <select className="form-control" value={request.status} onChange={e => saveMeta({ status: e.target.value })}>
                      {STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label className="form-label">Аудитор</label>
                    <select className="form-control" value={request.assigned_auditor?.id || ''} onChange={e => saveMeta({ assigned_auditor_id: e.target.value ? Number(e.target.value) : 0 })}>
                      <option value="">Не назначен</option>
                      {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                    </select>
                  </div>
                  <div className="form-group"><label className="form-label">Шаблон</label>
                    <select className="form-control" value={request.template?.id || ''} onChange={e => saveMeta({ template_id: e.target.value ? Number(e.target.value) : 0 })}>
                      <option value="">Не выбран</option>
                      {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                </>
              )}
              {request.audit_id && <button className="btn btn-outline" onClick={() => navigate(`/audits/${request.audit_id}`)} style={{ width: '100%' }}>Открыть созданный аудит #{request.audit_id}</button>}
            </div>
          </div>

          {isManager && !request.audit_id && (
            <div className="card">
              <div className="card-header"><div className="card-title">Преобразовать в аудит</div></div>
              <div className="card-body">
                <div className="form-group"><label className="form-label required">Шаблон</label>
                  <select className="form-control" value={convertForm.template_id} onChange={e => setConvertForm({ ...convertForm, template_id: e.target.value })}>
                    <option value="">Выбери шаблон</option>
                    {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label required">Аудитор</label>
                  <select className="form-control" value={convertForm.auditor_id} onChange={e => setConvertForm({ ...convertForm, auditor_id: e.target.value })}>
                    <option value="">Выбери аудитора</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                  </select>
                </div>
                <div className="form-group"><label className="form-label">Дата аудита</label><input type="date" className="form-control" value={convertForm.scheduled_date} onChange={e => setConvertForm({ ...convertForm, scheduled_date: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Название аудита</label><input className="form-control" value={convertForm.title} onChange={e => setConvertForm({ ...convertForm, title: e.target.value })} /></div>
                <div className="form-group"><label className="form-label">Описание аудита</label><textarea rows={3} className="form-control" value={convertForm.description} onChange={e => setConvertForm({ ...convertForm, description: e.target.value })} /></div>
                <button className="btn btn-primary" style={{ width: '100%' }} onClick={convertToAudit}><ClipboardCheck size={14} /> Создать аудит из заявки</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
