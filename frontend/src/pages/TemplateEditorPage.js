import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { templatesApi, getApiErrorMessage } from '../api';
import { ArrowLeft, Plus, Trash2, GripVertical, ChevronDown, ChevronUp, Upload, Download } from 'lucide-react';

const Q_TYPES = [
  { value: 'text', label: 'Текст' },
  { value: 'yesno', label: 'Да / Нет' },
  { value: 'number', label: 'Число' },
  { value: 'select', label: 'Список вариантов' },
  { value: 'photo', label: 'Файл / фото' },
  { value: 'signature', label: 'Подпись' },
];

const ANSWER_SCOPES = [
  { value: 'auditor', label: 'Заполняет аудитор' },
  { value: 'customer', label: 'Заполняет аудируемый' },
  { value: 'both', label: 'Могут оба' },
];

const newQuestion = () => ({
  _id: Date.now() + Math.random(),
  text: '',
  question_type: 'text',
  options: null,
  required: false,
  answer_scope: 'auditor',
  allow_comment: false,
  allow_photo: false,
  order: 0,
});
const newSection = () => ({ _id: Date.now() + Math.random(), title: 'Новый раздел', questions: [newQuestion()], order: 0 });

const normalizeOrder = (value, fallback = 0) => {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export default function TemplateEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const isNew = !id || id === 'new' || location.pathname.endsWith('/templates/new');
  const navigate = useNavigate();
  const fileRef = useRef(null);

  const [form, setForm] = useState({ name: '', description: '', audit_type: '', client: '', language: 'RU' });
  const [sections, setSections] = useState([newSection()]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [collapsed, setCollapsed] = useState({});

  useEffect(() => {
    if (!isNew) {
      templatesApi.get(id).then(res => {
        const t = res.data;
        setForm({ name: t.name || '', description: t.description || '', audit_type: t.audit_type || '', client: t.client || '', language: t.language || 'RU' });
        setSections((t.sections || []).map(s => ({
          ...s,
          _id: s.id,
          questions: (s.questions || []).map(q => ({
            ...q,
            _id: q.id,
            answer_scope: q.answer_scope || 'auditor',
            allow_comment: !!q.allow_comment,
            allow_photo: !!q.allow_photo,
          }))
        })));
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [id, isNew]);

  const addSection = () => setSections(prev => [...prev, newSection()]);
  const removeSection = sid => setSections(prev => prev.filter(s => s._id !== sid));
  const updateSection = (sid, title) => setSections(prev => prev.map(s => s._id === sid ? { ...s, title } : s));
  const addQuestion = sid => setSections(prev => prev.map(s => s._id === sid ? { ...s, questions: [...s.questions, newQuestion()] } : s));
  const removeQuestion = (sid, qid) => setSections(prev => prev.map(s => s._id === sid ? { ...s, questions: s.questions.filter(q => q._id !== qid) } : s));
  const updateQuestion = (sid, qid, field, value) => setSections(prev => prev.map(s => s._id === sid ? { ...s, questions: s.questions.map(q => q._id === qid ? { ...q, [field]: value } : q) } : s));

  const handleDownloadTemplate = async () => {
    try {
      const res = await templatesApi.downloadExcelTemplate();
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aac_template_questions.xlsx';
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError('Не удалось скачать шаблон Excel');
    }
  };

  const handleImportExcel = async (file) => {
    if (!file) return;
    try {
      const res = await templatesApi.importExcel(file);
      const importedSections = (res.data.sections || []).map((s, si) => ({
        _id: Date.now() + Math.random() + si,
        title: s.title,
        order: s.order ?? si,
        questions: (s.questions || []).map((q, qi) => ({
          _id: Date.now() + Math.random() + si + qi,
          text: q.text || '',
          question_type: q.question_type || 'text',
          options: q.options || null,
          required: !!q.required,
          answer_scope: q.answer_scope || 'auditor',
          allow_comment: !!q.allow_comment,
          allow_photo: !!q.allow_photo,
          order: normalizeOrder(q.order, qi),
        })),
      }));
      if (!importedSections.length) {
        setError('В Excel не найдено вопросов для импорта');
        return;
      }
      const shouldReplace = window.confirm('Заменить текущие разделы и вопросы содержимым из Excel?');
      if (!shouldReplace) return;
      setSections(importedSections);
      setError('');
    } catch (e) {
      // FIX: e.response?.data?.detail can be a Pydantic array → React render crash
      setError(getApiErrorMessage(e) || 'Ошибка импорта Excel');
    }
  };

  const handleSave = async (andPublish = false) => {
    if (!form.name.trim()) { setError('Введите название шаблона'); return; }
    if (!sections.length) { setError('Добавьте хотя бы один раздел'); return; }
    for (const section of sections) {
      if (!section.title?.trim()) { setError('У каждого раздела должно быть название'); return; }
      if (!section.questions?.length) { setError(`В разделе «${section.title || 'Без названия'}» нет вопросов`); return; }
      for (const question of section.questions) {
        if (!question.text?.trim()) { setError(`В разделе «${section.title || 'Без названия'}» есть вопрос без текста`); return; }
        if (question.question_type === 'select') {
          const options = typeof question.options === 'string'
            ? question.options.split(',').map(x => x.trim()).filter(Boolean)
            : Array.isArray(question.options) ? question.options.filter(Boolean) : [];
          if (!options.length) { setError(`Для вопроса «${question.text}» заполните варианты ответа через запятую`); return; }
        }
      }
    }
    setSaving(true); setError('');
    try {
      const payload = {
        ...form,
        status: andPublish ? 'published' : 'draft',
        sections: sections.map((s, i) => ({
          title: s.title,
          order: normalizeOrder(s.order, i),
          questions: s.questions.map((q, j) => ({
            text: q.text,
            question_type: q.question_type,
            options: q.question_type === 'select'
              ? (typeof q.options === 'string'
                  ? q.options.split(',').map(x => x.trim()).filter(Boolean)
                  : Array.isArray(q.options) ? q.options : [])
              : null,
            required: q.required,
            answer_scope: q.answer_scope || 'auditor',
            allow_comment: !!q.allow_comment,
            allow_photo: !!q.allow_photo,
            order: normalizeOrder(q.order, j),
          }))
        }))
      };
      if (isNew) {
        try {
          await templatesApi.create(payload);
        } catch (err) {
          const msg = getApiErrorMessage(err) || '';
          if (msg.toLowerCase().includes('valid integer') || msg.toLowerCase().includes('integer')) {
            await templatesApi.saveNewCompat(payload, andPublish);
          } else {
            throw err;
          }
        }
      } else {
        await templatesApi.update(id, payload);
      }
      navigate('/templates');
    } catch (e) {
      // FIX: detail may be array/object — use getApiErrorMessage to get a safe string
      setError(getApiErrorMessage(e) || 'Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading-center"><div className="spinner" /></div>;

  const totalQuestions = sections.reduce((sum, s) => sum + s.questions.length, 0);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/templates')}><ArrowLeft size={14} /> Назад</button>
        <h1 style={{ fontSize: '20px', fontWeight: '700', flex: 1 }}>{isNew ? 'Новый шаблон' : 'Редактирование шаблона'}</h1>
        <input ref={fileRef} type="file" accept=".xlsx" style={{ display: 'none' }} onChange={e => { const file = e.target.files?.[0]; handleImportExcel(file); e.target.value = ''; }} />
        <button className="btn btn-outline" onClick={() => fileRef.current?.click()}><Upload size={14} /> Выгрузить вопросы из Excel</button>
        <button className="btn btn-outline" onClick={handleDownloadTemplate}><Download size={14} /> Скачать шаблон Excel</button>
        <button className="btn btn-outline" onClick={() => handleSave(false)} disabled={saving}>Сохранить черновик</button>
        <button className="btn btn-primary" onClick={() => handleSave(true)} disabled={saving}>{saving ? 'Сохранение...' : 'Сохранить и опубликовать'}</button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: '20px' }}>
        <div className="card-header"><div className="card-title">Основные параметры</div></div>
        <div className="card-body">
          <div className="form-row">
            <div className="form-group"><label className="form-label required">Название шаблона</label><input className="form-control" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Клиент</label><input className="form-control" value={form.client} onChange={e => setForm(p => ({ ...p, client: e.target.value }))} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label className="form-label">Тип аудита</label><input className="form-control" value={form.audit_type} onChange={e => setForm(p => ({ ...p, audit_type: e.target.value }))} /></div>
            <div className="form-group"><label className="form-label">Язык</label><select className="form-control" value={form.language} onChange={e => setForm(p => ({ ...p, language: e.target.value }))}><option value="RU">RU</option><option value="EN">EN</option></select></div>
          </div>
          <div className="form-group"><label className="form-label">Описание</label><textarea className="form-control" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows={2} /></div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: '600' }}>Разделы чек-листа ({sections.length} разд. · {totalQuestions} вопр.)</h2>
        <button className="btn btn-outline btn-sm" onClick={addSection}><Plus size={14} /> Добавить раздел</button>
      </div>

      {sections.map(section => (
        <div key={section._id} className="section-block">
          <div className="section-header">
            <GripVertical size={16} color="#aaa" />
            <input className="section-title-input" value={section.title} onChange={e => updateSection(section._id, e.target.value)} />
            <span style={{ fontSize: '12px', color: '#888' }}>{section.questions.length} вопр.</span>
            <button className="btn btn-ghost btn-sm" onClick={() => setCollapsed(p => ({ ...p, [section._id]: !p[section._id] }))}>{collapsed[section._id] ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</button>
            {sections.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => removeSection(section._id)} style={{ color: '#C0392B' }}><Trash2 size={14} /></button>}
          </div>

          {!collapsed[section._id] && (<>
            {section.questions.map((q, qi) => (
              <div key={q._id} className="question-row" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, width: '100%', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span style={{ color: '#aaa', fontSize: '12px', minWidth: '20px' }}>{qi + 1}.</span>
                  <input className="question-text-input" placeholder="Текст вопроса..." value={q.text} onChange={e => updateQuestion(section._id, q._id, 'text', e.target.value)} />
                  <select className="form-control" style={{ maxWidth: 180 }} value={q.question_type} onChange={e => updateQuestion(section._id, q._id, 'question_type', e.target.value)}>{Q_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
                  <select className="form-control" style={{ maxWidth: 220 }} value={q.answer_scope || 'auditor'} onChange={e => updateQuestion(section._id, q._id, 'answer_scope', e.target.value)}>{ANSWER_SCOPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', cursor: 'pointer', whiteSpace: 'nowrap' }}><input type="checkbox" checked={q.required} onChange={e => updateQuestion(section._id, q._id, 'required', e.target.checked)} /> Обяз.</label>
                  {section.questions.length > 1 && <button className="btn btn-ghost btn-sm" onClick={() => removeQuestion(section._id, q._id)} style={{ color: '#C0392B' }}><Trash2 size={13} /></button>}
                </div>
                <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', paddingLeft: 28 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input type="checkbox" checked={!!q.allow_comment} onChange={e => updateQuestion(section._id, q._id, 'allow_comment', e.target.checked)} />
                    Текстовое пояснение
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <input type="checkbox" checked={!!q.allow_photo} onChange={e => updateQuestion(section._id, q._id, 'allow_photo', e.target.checked)} />
                    Возможность приложить файл
                  </label>
                </div>
                {q.question_type === 'select' && (
                  <input className="form-control" style={{ width: '100%' }} placeholder="Варианты через запятую: Да, Нет, N/A" value={Array.isArray(q.options) ? q.options.join(', ') : (q.options || '')} onChange={e => updateQuestion(section._id, q._id, 'options', e.target.value)} />
                )}
              </div>
            ))}
            <div style={{ padding: '8px 16px', borderTop: '1px solid #f5f5f5' }}><button className="btn btn-ghost btn-sm" onClick={() => addQuestion(section._id)}><Plus size={13} /> Добавить вопрос</button></div>
          </>)}
        </div>
      ))}
    </div>
  );
}
