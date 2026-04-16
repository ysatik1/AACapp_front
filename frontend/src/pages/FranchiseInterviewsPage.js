import React, { useEffect, useState } from 'react';
import { auditsApi, franchiseInterviewsApi, getApiErrorMessage } from '../api';

const defaultQuestions = [
  'Опишите последовательность операций при подготовке поверхности к футеровке',
  'Какие параметры контроля температуры указаны в технологической карте?',
  'Какие документы заполняются на этапе скрытых работ?',
  'Где находятся актуальные версии технологических карт?',
  'Какие СИЗ обязательны при работе?',
  'Что делать при обнаружении отклонения от технологического регламента?',
  'Где ознакомиться с картами рисков?',
  'Какие формы отчетности по проекту нужно предоставлять?',
  'Какие элементы фирменного стиля обязательны?',
  'Какая информация является конфиденциальной?',
];

const initialForm = {
  audit_id: '',
  employee_name: '',
  employee_position: '',
  employee_experience: '',
  last_training_date: '',
  location: '',
  interview_goal: 'Оценка понимания стандартов и процедур франшизы',
  attendees: '',
  questions: defaultQuestions.map((q) => `${q}|`).join('\n'),
  practical_task: '',
  practical_result: '',
  overall_comment: '',
};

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

export default function FranchiseInterviewsPage() {
  const [audits, setAudits] = useState([]);
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const [auditsRes, itemsRes] = await Promise.all([auditsApi.list(), franchiseInterviewsApi.list()]);
      setAudits(Array.isArray(auditsRes.data) ? auditsRes.data : []);
      setItems(Array.isArray(itemsRes.data) ? itemsRes.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await franchiseInterviewsApi.create({
        ...form,
        audit_id: Number(form.audit_id),
        attendees: form.attendees.split('\n').filter(Boolean).map((row) => {
          const [name, role = ''] = row.split('|');
          return { name: name?.trim(), role: role?.trim() };
        }),
        questions: form.questions.split('\n').filter(Boolean).map((row) => {
          const [question, comment = ''] = row.split('|');
          return { question: question?.trim(), comment: comment?.trim(), score: 'pending' };
        }),
      });
      setForm(initialForm);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const downloadPdf = async (row) => {
    try {
      const res = await franchiseInterviewsApi.pdf(row.id);
      saveBlob(res, `franchise_interview_${row.id}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-03 · Чек-листы собеседований</h1>
        <p>
          Форма фиксирует проверку компетенций, знания стандартов, практическое задание и
          комментарии аудитора по каждому сотруднику.
        </p>
      </div>
      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Новый лист собеседования</div></div>
        <div className="card-body">
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Аудит</label>
                <select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value })} required>
                  <option value="">Выберите аудит</option>
                  {audits.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Сотрудник</label>
                <input className="form-control" value={form.employee_name} onChange={(e) => setForm({ ...form, employee_name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Должность</label>
                <input className="form-control" value={form.employee_position} onChange={(e) => setForm({ ...form, employee_position: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Стаж</label>
                <input className="form-control" value={form.employee_experience} onChange={(e) => setForm({ ...form, employee_experience: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Дата последнего обучения</label>
                <input type="date" className="form-control" value={form.last_training_date} onChange={(e) => setForm({ ...form, last_training_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Место проведения</label>
                <input className="form-control" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Присутствуют (Имя|роль)</label>
              <textarea className="form-control" rows={3} value={form.attendees} onChange={(e) => setForm({ ...form, attendees: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Вопросы и комментарии аудитора (вопрос|комментарий)</label>
              <textarea className="form-control" rows={10} value={form.questions} onChange={(e) => setForm({ ...form, questions: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Практическое задание</label>
                <textarea className="form-control" rows={3} value={form.practical_task} onChange={(e) => setForm({ ...form, practical_task: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Результат</label>
                <input className="form-control" value={form.practical_result} onChange={(e) => setForm({ ...form, practical_result: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Общий комментарий</label>
              <textarea className="form-control" rows={3} value={form.overall_comment} onChange={(e) => setForm({ ...form, overall_comment: e.target.value })} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-primary">Сохранить лист</button></div>
          </form>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><div className="card-title">История собеседований</div></div>
        <div className="card-body table-wrap">
          <table>
            <thead><tr><th>Аудит</th><th>Сотрудник</th><th>Должность</th><th>Обучение</th><th>Практика</th><th></th></tr></thead>
            <tbody>
              {items.length ? items.map((i) => (
                <tr key={i.id}>
                  <td>{i.audit?.title || '—'}</td>
                  <td>{i.employee_name}</td>
                  <td>{i.employee_position || '—'}</td>
                  <td>{i.last_training_date?.slice(0, 10) || '—'}</td>
                  <td>{i.practical_result || '—'}</td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => downloadPdf(i)}>PDF</button></td>
                </tr>
              )) : <tr><td colSpan={6}>Пока нет собеседований.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
