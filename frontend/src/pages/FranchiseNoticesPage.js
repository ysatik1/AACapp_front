import React, { useEffect, useState } from 'react';
import { auditsApi, franchiseNoticesApi, getApiErrorMessage } from '../api';

const defaultDocs = [
  'Уставные документы',
  'Подтверждения компетенций персонала',
  'Финансовая отчетность',
  'Документация по проектам',
  'Документы по закупкам',
  'Юридические шаблоны',
  'Фотоотчеты',
  'Документы по предыдущим аудитам',
];

const initialForm = {
  audit_id: '',
  notice_number: '',
  audit_kind: 'regular',
  start_date: '',
  end_date: '',
  duration_days: 1,
  locations: '',
  audit_team: 'Ведущий аудитор|\nЭксперт-технолог|\nЭксперт-финансист|\nЮрист|',
  goals:
    'Проверка условий договора\nОценка стандартов франшизы\nКомпетенции персонала\nФинансы и роялти\nБренд и конфиденциальность',
  requested_documents: defaultDocs.join('\n'),
  day1:
    '10:00-10:30|Вводное совещание\n10:30-11:30|Оргструктура\n11:30-13:00|Технологический процесс (документы)\n14:00-16:00|Технологический процесс (объект)\n16:00-16:30|Обучение и компетенции\n16:30-17:00|Предварительные итоги дня',
  day2:
    '09:00-10:30|Финансово-экономическая деятельность\n10:30-11:15|Использование бренда\n11:15-12:00|Работа с библиотекой знаний\n12:00-13:00|Юридическое соответствие и конфиденциальность\n14:00-15:30|Итоговое совещание',
  requirements:
    'Назначить ответственного представителя\nОбеспечить доступ к документам и объектам\nОбеспечить возможность собеседований и фото\nПредоставить рабочее место',
  access_consequence:
    'Отказ в доступе рассматривается как существенное нарушение условий Договора и самостоятельное основание для критического несоответствия.',
  result_delivery_note:
    'Итоговый Акт аудита будет направлен в течение 3 рабочих дней. Возражения можно представить в течение 5 рабочих дней.',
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

export default function FranchiseNoticesPage() {
  const [audits, setAudits] = useState([]);
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [auditsRes, noticesRes] = await Promise.all([
        auditsApi.list(),
        franchiseNoticesApi.list(),
      ]);
      setAudits(Array.isArray(auditsRes.data) ? auditsRes.data : []);
      setItems(Array.isArray(noticesRes.data) ? noticesRes.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toTeam = (text) =>
    text
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((row) => {
        const [name, role = ''] = row.split('|');
        return { name: name?.trim(), role: role?.trim() };
      });

  const toProgram = (text, day) =>
    text
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((row) => {
        const [time = '', activity = ''] = row.split('|');
        return { day, time: time.trim(), activity: activity.trim() };
      });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await franchiseNoticesApi.upsert({
        ...form,
        audit_id: Number(form.audit_id),
        duration_days: Number(form.duration_days) || null,
        locations: form.locations
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .map((address) => ({ address })),
        audit_team: toTeam(form.audit_team),
        goals: form.goals.split('\n').map((x) => x.trim()).filter(Boolean),
        requested_documents: form.requested_documents
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
        program_days: [...toProgram(form.day1, 'День 1'), ...toProgram(form.day2, 'День 2')],
        franchisee_requirements: form.requirements.split('\n').map((x) => x.trim()).filter(Boolean),
      });
      setForm(initialForm);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const downloadPdf = async (row) => {
    try {
      const res = await franchiseNoticesApi.pdf(row.id);
      saveBlob(res, `franchise_notice_${row.notice_number || row.id}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-01 · Уведомления франчайзи</h1>
        <p>
          Форма покрывает официальное уведомление, перечень документов, состав аудиторской
          группы и детальную программу проверки.
        </p>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Сформировать уведомление</div></div>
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
                <label className="form-label">Исх. №</label>
                <input className="form-control" value={form.notice_number} onChange={(e) => setForm({ ...form, notice_number: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Тип аудита</label>
                <select className="form-control" value={form.audit_kind} onChange={(e) => setForm({ ...form, audit_kind: e.target.value })}>
                  <option value="initial">Первичный</option>
                  <option value="regular">Плановый</option>
                  <option value="unplanned">Внеплановый</option>
                  <option value="thematic">Тематический</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Начало</label>
                <input type="date" className="form-control" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Окончание</label>
                <input type="date" className="form-control" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Длительность, дн.</label>
                <input type="number" className="form-control" value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Объекты для выездной проверки</label>
              <textarea className="form-control" rows={3} value={form.locations} onChange={(e) => setForm({ ...form, locations: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Состав группы (Имя|роль)</label>
              <textarea className="form-control" rows={4} value={form.audit_team} onChange={(e) => setForm({ ...form, audit_team: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Цели аудита</label>
                <textarea className="form-control" rows={6} value={form.goals} onChange={(e) => setForm({ ...form, goals: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Запрашиваемые документы</label>
                <textarea className="form-control" rows={6} value={form.requested_documents} onChange={(e) => setForm({ ...form, requested_documents: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Программа Дня 1 (время|мероприятие)</label>
                <textarea className="form-control" rows={7} value={form.day1} onChange={(e) => setForm({ ...form, day1: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Программа Дня 2 (время|мероприятие)</label>
                <textarea className="form-control" rows={7} value={form.day2} onChange={(e) => setForm({ ...form, day2: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Требования к франчайзи</label>
              <textarea className="form-control" rows={4} value={form.requirements} onChange={(e) => setForm({ ...form, requirements: e.target.value })} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Последствия отказа в доступе</label>
                <textarea className="form-control" rows={3} value={form.access_consequence} onChange={(e) => setForm({ ...form, access_consequence: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Порядок предоставления результатов</label>
                <textarea className="form-control" rows={3} value={form.result_delivery_note} onChange={(e) => setForm({ ...form, result_delivery_note: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" disabled={saving}>{saving ? 'Сохраняем...' : 'Сохранить уведомление'}</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Журнал уведомлений</div></div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr><th>Исх. №</th><th>Аудит</th><th>Тип</th><th>Сроки</th><th>Длительность</th><th></th></tr>
            </thead>
            <tbody>
              {items.length ? items.map((i) => (
                <tr key={i.id}>
                  <td>{i.notice_number || '—'}</td>
                  <td>{i.audit?.title || '—'}</td>
                  <td>{i.audit_kind}</td>
                  <td>{i.start_date?.slice(0, 10) || '—'} — {i.end_date?.slice(0, 10) || '—'}</td>
                  <td>{i.duration_days || '—'}</td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => downloadPdf(i)}>PDF</button></td>
                </tr>
              )) : <tr><td colSpan={6}>Пока нет уведомлений.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
