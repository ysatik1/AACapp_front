import React, { useEffect, useMemo, useState } from 'react';
import { auditsApi, franchiseProgramsApi, getApiErrorMessage } from '../api';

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

const emptyPlanRow = { slot: '', participant: '', activity: '' };
const emptyTeamRow = { name: '', role: '' };

export default function FranchiseProgramsPage() {
  const [audits, setAudits] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    audit_id: '',
    program_number: '',
    status: 'draft',
    period_start: '',
    period_end: '',
    scopeText: '',
    documentsText: '',
    criteriaText: '',
    logistics_note: '',
    approved_by_name: '',
    approved_at: '',
    interview_plan: [{ ...emptyPlanRow }],
    team: [{ ...emptyTeamRow }],
  });

  const load = async () => {
    try {
      const [a, p] = await Promise.all([auditsApi.list(), franchiseProgramsApi.list()]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setItems(Array.isArray(p.data) ? p.data : []);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await franchiseProgramsApi.upsert({
        audit_id: Number(form.audit_id),
        program_number: form.program_number,
        status: form.status,
        period_start: form.period_start || null,
        period_end: form.period_end || null,
        scope: form.scopeText.split('\n').map((x) => x.trim()).filter(Boolean),
        requested_documents: form.documentsText.split('\n').map((x) => x.trim()).filter(Boolean),
        criteria: form.criteriaText.split('\n').map((x) => x.trim()).filter(Boolean),
        logistics_note: form.logistics_note,
        approved_by_name: form.approved_by_name,
        approved_at: form.approved_at || null,
        interview_plan: form.interview_plan.filter((x) => x.slot || x.participant || x.activity),
        team: form.team.filter((x) => x.name || x.role),
      });
      setForm({
        audit_id: '',
        program_number: '',
        status: 'draft',
        period_start: '',
        period_end: '',
        scopeText: '',
        documentsText: '',
        criteriaText: '',
        logistics_note: '',
        approved_by_name: '',
        approved_at: '',
        interview_plan: [{ ...emptyPlanRow }],
        team: [{ ...emptyTeamRow }],
      });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const editItem = (row) => {
    setForm({
      audit_id: row.audit_id ? String(row.audit_id) : '',
      program_number: row.program_number || '',
      status: row.status || 'draft',
      period_start: row.period_start ? row.period_start.slice(0, 10) : '',
      period_end: row.period_end ? row.period_end.slice(0, 10) : '',
      scopeText: (row.scope || []).join('\n'),
      documentsText: (row.requested_documents || []).join('\n'),
      criteriaText: (row.criteria || []).join('\n'),
      logistics_note: row.logistics_note || '',
      approved_by_name: row.approved_by_name || '',
      approved_at: row.approved_at ? row.approved_at.slice(0, 10) : '',
      interview_plan: row.interview_plan?.length ? row.interview_plan : [{ ...emptyPlanRow }],
      team: row.team?.length ? row.team : [{ ...emptyTeamRow }],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const downloadPdf = async (row) => {
    try {
      const res = await franchiseProgramsApi.pdf(row.id);
      saveBlob(res, `franchise_program_${row.program_number || row.id}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const deleteItem = async (id) => {
    if (!window.confirm('Удалить программу аудита?')) return;
    try {
      await franchiseProgramsApi.delete(id);
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const stats = useMemo(() => ({
    total: items.length,
    approved: items.filter((x) => x.status === 'approved').length,
    active: items.filter((x) => ['approved', 'in_progress'].includes(x.status)).length,
  }), [items]);

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-02 · Программа аудита франчайзи</h1>
        <p>Отдельная формализованная программа аудита: области проверки, документы, график интервью, состав группы и критерии оценки.</p>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="stats-grid" style={{ marginBottom: 16 }}>
        <div className="stat-card"><div className="stat-label">Всего программ</div><div className="stat-value">{stats.total}</div></div>
        <div className="stat-card"><div className="stat-label">Утверждено</div><div className="stat-value">{stats.approved}</div></div>
        <div className="stat-card"><div className="stat-label">Активны</div><div className="stat-value">{stats.active}</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Создать / обновить программу</div></div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Аудит</label>
                <select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value })} required>
                  <option value="">Выберите аудит</option>
                  {audits.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Номер программы</label>
                <input className="form-control" value={form.program_number} onChange={(e) => setForm({ ...form, program_number: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Статус</label>
                <select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="draft">Черновик</option>
                  <option value="agreed">Согласовано</option>
                  <option value="approved">Утверждено</option>
                  <option value="in_progress">В работе</option>
                  <option value="completed">Завершено</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Период с</label>
                <input type="date" className="form-control" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Период по</label>
                <input type="date" className="form-control" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Согласовал</label>
                <input className="form-control" value={form.approved_by_name} onChange={(e) => setForm({ ...form, approved_by_name: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Дата согласования</label>
                <input type="date" className="form-control" value={form.approved_at} onChange={(e) => setForm({ ...form, approved_at: e.target.value })} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Области проверки</label>
                <textarea className="form-control" rows={6} value={form.scopeText} onChange={(e) => setForm({ ...form, scopeText: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Запрашиваемые документы</label>
                <textarea className="form-control" rows={6} value={form.documentsText} onChange={(e) => setForm({ ...form, documentsText: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Критерии оценки</label>
                <textarea className="form-control" rows={6} value={form.criteriaText} onChange={(e) => setForm({ ...form, criteriaText: e.target.value })} />
              </div>
            </div>

            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="card-title">График интервью и наблюдений</div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((prev) => ({ ...prev, interview_plan: [...prev.interview_plan, { ...emptyPlanRow }] }))}>Добавить строку</button>
              </div>
              <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                {form.interview_plan.map((row, idx) => (
                  <div className="form-row" key={idx}>
                    <div className="form-group">
                      <label className="form-label">Время / день</label>
                      <input className="form-control" value={row.slot || ''} onChange={(e) => {
                        const next = [...form.interview_plan]; next[idx] = { ...next[idx], slot: e.target.value }; setForm({ ...form, interview_plan: next });
                      }} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Участник / роль</label>
                      <input className="form-control" value={row.participant || ''} onChange={(e) => {
                        const next = [...form.interview_plan]; next[idx] = { ...next[idx], participant: e.target.value }; setForm({ ...form, interview_plan: next });
                      }} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Активность</label>
                      <input className="form-control" value={row.activity || ''} onChange={(e) => {
                        const next = [...form.interview_plan]; next[idx] = { ...next[idx], activity: e.target.value }; setForm({ ...form, interview_plan: next });
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="card-title">Состав аудиторской группы</div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((prev) => ({ ...prev, team: [...prev.team, { ...emptyTeamRow }] }))}>Добавить участника</button>
              </div>
              <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                {form.team.map((row, idx) => (
                  <div className="form-row" key={idx}>
                    <div className="form-group">
                      <label className="form-label">ФИО</label>
                      <input className="form-control" value={row.name || ''} onChange={(e) => {
                        const next = [...form.team]; next[idx] = { ...next[idx], name: e.target.value }; setForm({ ...form, team: next });
                      }} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Роль</label>
                      <input className="form-control" value={row.role || ''} onChange={(e) => {
                        const next = [...form.team]; next[idx] = { ...next[idx], role: e.target.value }; setForm({ ...form, team: next });
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Организационные примечания</label>
              <textarea className="form-control" rows={4} value={form.logistics_note} onChange={(e) => setForm({ ...form, logistics_note: e.target.value })} />
            </div>

            <div><button className="btn btn-primary" type="submit">Сохранить программу</button></div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Реестр программ</div></div>
        <div className="card-body">
          <table className="table">
            <thead><tr><th>Номер</th><th>Аудит</th><th>Статус</th><th>Период</th><th>Обновлено</th><th></th></tr></thead>
            <tbody>
              {items.length ? items.map((row) => (
                <tr key={row.id}>
                  <td>{row.program_number || '—'}</td>
                  <td>{row.audit?.title || '—'}</td>
                  <td>{row.status_label}</td>
                  <td>{row.period_start ? row.period_start.slice(0, 10) : '—'} — {row.period_end ? row.period_end.slice(0, 10) : '—'}</td>
                  <td>{row.updated_at ? row.updated_at.slice(0, 10) : '—'}</td>
                  <td style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => editItem(row)}>Редактировать</button>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => downloadPdf(row)}>PDF</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteItem(row.id)}>Удалить</button>
                  </td>
                </tr>
              )) : <tr><td colSpan={6}>Пока нет программ аудита.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
