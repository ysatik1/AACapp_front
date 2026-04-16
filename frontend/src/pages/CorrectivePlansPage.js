import React, { useEffect, useMemo, useState } from 'react';
import { correctivePlansApi, auditsApi, auditReportsApi, procedureControlApi, getApiErrorMessage } from '../api';

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

const emptyItem = { description: '', requirement_ref: '', risk_level: 'medium', elimination_status: 'open', note: '' };

function mergeProcedureState(current, patch, auditId) {
  return {
    audit_id: Number(auditId),
    control_mode_snapshot: current?.control_mode_snapshot || 'customer',
    program_status: current?.program_status || 'draft',
    report_status: current?.report_status || 'draft',
    disagreement_status: current?.disagreement_status || 'none',
    corrective_status: patch.corrective_status ?? current?.corrective_status ?? 'open',
    verification_status: patch.verification_status ?? current?.verification_status ?? 'pending',
    closing_status: current?.closing_status || 'open',
    conflict_checked: current?.conflict_checked ?? false,
    confidentiality_ack: current?.confidentiality_ack ?? false,
    kickoff_done: current?.kickoff_done ?? false,
    closing_meeting_done: current?.closing_meeting_done ?? false,
    object_notified_at: current?.object_notified_at ?? null,
    evidence_verified_at: patch.evidence_verified_at ?? current?.evidence_verified_at ?? null,
    verified_by_name: patch.verified_by_name ?? current?.verified_by_name ?? '',
    disagreement_note: current?.disagreement_note || '',
    closing_note: patch.closing_note ?? current?.closing_note ?? '',
  };
}

export default function CorrectivePlansPage() {
  const [plans, setPlans] = useState([]);
  const [audits, setAudits] = useState([]);
  const [reports, setReports] = useState([]);
  const [states, setStates] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    audit_id: '',
    report_id: '',
    number: `Ф-АУД-04/${new Date().getFullYear()}`,
    status: 'open',
    responsible_name: '',
    due_date: '',
    items: [{ ...emptyItem }],
    corrective_status: 'open',
    verification_status: 'pending',
    evidence_verified_at: '',
    verified_by_name: '',
    closing_note: '',
  });

  const load = async () => {
    setError('');
    const [plansRes, auditsRes, reportsRes, statesRes] = await Promise.allSettled([
      correctivePlansApi.list(),
      auditsApi.list(),
      auditReportsApi.list(),
      procedureControlApi.list(),
    ]);

    const messages = [];

    if (plansRes.status === 'fulfilled') {
      setPlans(Array.isArray(plansRes.value.data) ? plansRes.value.data : []);
    } else {
      setPlans([]);
      messages.push(`ПКПД: ${getApiErrorMessage(plansRes.reason)}`);
    }

    if (auditsRes.status === 'fulfilled') {
      setAudits(Array.isArray(auditsRes.value.data) ? auditsRes.value.data : []);
    } else {
      setAudits([]);
      messages.push(`Аудиты: ${getApiErrorMessage(auditsRes.reason)}`);
    }

    if (reportsRes.status === 'fulfilled') {
      setReports(Array.isArray(reportsRes.value.data) ? reportsRes.value.data : []);
    } else {
      setReports([]);
      messages.push(`Отчёты: ${getApiErrorMessage(reportsRes.reason)}`);
    }

    if (statesRes.status === 'fulfilled') {
      setStates(Array.isArray(statesRes.value.data) ? statesRes.value.data : []);
    } else {
      setStates([]);
      messages.push(`Контур процедуры: ${getApiErrorMessage(statesRes.reason)}`);
    }

    if (messages.length) {
      setError(messages.join(' · '));
    }
  };

  useEffect(() => { load(); }, []);

  const stateByAudit = useMemo(() => Object.fromEntries(states.map((x) => [String(x.audit_id), x])), [states]);
  const reportsForAudit = useMemo(() => {
    if (!form.audit_id) return reports;
    return reports.filter((x) => String(x.audit_id) === String(form.audit_id));
  }, [reports, form.audit_id]);

  useEffect(() => {
    if (!form.audit_id) return;
    const state = stateByAudit[String(form.audit_id)];
    if (!state) return;
    setForm((prev) => ({
      ...prev,
      corrective_status: state.corrective_status || prev.corrective_status,
      verification_status: state.verification_status || prev.verification_status,
      evidence_verified_at: state.evidence_verified_at ? String(state.evidence_verified_at).slice(0, 10) : '',
      verified_by_name: state.verified_by_name || '',
      closing_note: state.closing_note || '',
    }));
  }, [form.audit_id, stateByAudit]);

  const exportPdf = async (item) => {
    try {
      const res = await correctivePlansApi.pdf(item.id);
      downloadBlob(res.data, `${item.number || `corrective_plan_${item.id}`}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => ({ ...prev, items: prev.items.map((item, i) => (i === idx ? { ...item, [field]: value } : item)) }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await correctivePlansApi.upsert({ ...form, audit_id: Number(form.audit_id), report_id: form.report_id ? Number(form.report_id) : null });

      let followUpError = '';
      if (form.audit_id) {
        const currentState = stateByAudit[String(form.audit_id)];
        try {
          await procedureControlApi.upsert(
            mergeProcedureState(currentState, {
              corrective_status: form.corrective_status,
              verification_status: form.verification_status,
              evidence_verified_at: form.evidence_verified_at || null,
              verified_by_name: form.verified_by_name,
              closing_note: form.closing_note,
            }, form.audit_id)
          );
        } catch (syncError) {
          followUpError = `ПКПД сохранён, но контур процедуры не синхронизирован: ${getApiErrorMessage(syncError)}`;
        }
      }
      setForm({ audit_id: '', report_id: '', number: `Ф-АУД-04/${new Date().getFullYear()}`, status: 'open', responsible_name: '', due_date: '', items: [{ ...emptyItem }], corrective_status: 'open', verification_status: 'pending', evidence_verified_at: '', verified_by_name: '', closing_note: '' });
      await load();
      if (followUpError) setError(followUpError);
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-04 · План корректирующих и предупреждающих действий</h1>
        <p>ПКПД увязан с процедурой: статус контроля, верификация доказательств и формальное основание закрытия.</p>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Новый ПКПД</div></div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Аудит</label><select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value, report_id: '' })} required><option value="">Выберите аудит...</option>{audits.map((item) => <option key={item.id} value={item.id}>{item.title || `Аудит #${item.id}`}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Отчёт</label><select className="form-control" value={form.report_id} onChange={(e) => setForm({ ...form, report_id: e.target.value })}><option value="">Не выбран</option>{reportsForAudit.map((item) => <option key={item.id} value={item.id}>{item.report_number}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Номер ПКПД</label><input className="form-control" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Статус документа</label><select className="form-control" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="open">Открыт</option><option value="in_progress">В работе</option><option value="verification">На верификации</option><option value="closed">Закрыт</option></select></div>
              <div className="form-group"><label className="form-label">Статус по процедуре</label><select className="form-control" value={form.corrective_status} onChange={(e) => setForm({ ...form, corrective_status: e.target.value })}><option value="not_required">Не требуется</option><option value="open">Открыты</option><option value="in_progress">В работе</option><option value="customer_control">Контроль у заказчика</option><option value="closed">Закрыты</option></select></div>
              <div className="form-group"><label className="form-label">Верификация</label><select className="form-control" value={form.verification_status} onChange={(e) => setForm({ ...form, verification_status: e.target.value })}><option value="pending">Ожидается</option><option value="in_review">Проверяется</option><option value="verified">Подтверждено</option><option value="rejected">Отклонено</option><option value="not_required">Не требуется</option></select></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Ответственный со стороны объекта</label><input className="form-control" value={form.responsible_name} onChange={(e) => setForm({ ...form, responsible_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Общий срок выполнения</label><input className="form-control" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Дата верификации доказательств</label><input className="form-control" type="date" value={form.evidence_verified_at} onChange={(e) => setForm({ ...form, evidence_verified_at: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Верифицировал</label><input className="form-control" value={form.verified_by_name} onChange={(e) => setForm({ ...form, verified_by_name: e.target.value })} /></div>
            </div>
            <div className="form-group"><label className="form-label">Основание закрытия / комментарий</label><textarea className="form-control" rows={2} value={form.closing_note} onChange={(e) => setForm({ ...form, closing_note: e.target.value })} /></div>
            <div className="card" style={{ border: '1px solid #eee' }}>
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div className="card-title">Мероприятия</div><button type="button" className="btn btn-outline" onClick={() => setForm((prev) => ({ ...prev, items: [...prev.items, { ...emptyItem }] }))}>Добавить мероприятие</button></div>
              <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                {form.items.map((item, idx) => (
                  <div key={idx} className="card" style={{ border: '1px dashed #ddd' }}>
                    <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                      <div className="form-group"><label className="form-label">Описание мероприятия</label><textarea className="form-control" rows={2} value={item.description} onChange={(e) => updateItem(idx, 'description', e.target.value)} required /></div>
                      <div className="form-row">
                        <div className="form-group"><label className="form-label">Требование / ссылка</label><input className="form-control" value={item.requirement_ref} onChange={(e) => updateItem(idx, 'requirement_ref', e.target.value)} /></div>
                        <div className="form-group"><label className="form-label">Уровень риска</label><select className="form-control" value={item.risk_level} onChange={(e) => updateItem(idx, 'risk_level', e.target.value)}><option value="high">Высокий</option><option value="medium">Средний</option><option value="low">Низкий</option><option value="recommendation">Рекомендация</option></select></div>
                        <div className="form-group"><label className="form-label">Статус выполнения</label><select className="form-control" value={item.elimination_status} onChange={(e) => updateItem(idx, 'elimination_status', e.target.value)}><option value="open">Открыто</option><option value="in_progress">В работе</option><option value="verification">Проверка доказательств</option><option value="closed">Закрыто</option></select></div>
                      </div>
                      <div className="form-group"><label className="form-label">Комментарий / доказательства</label><textarea className="form-control" rows={2} value={item.note} onChange={(e) => updateItem(idx, 'note', e.target.value)} /></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Сохранение...' : 'Сохранить ПКПД'}</button></div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Реестр ПКПД</div></div>
        <div className="card-body table-wrap">
          <table className="table">
            <thead><tr><th>Номер</th><th>Аудит</th><th>Статус</th><th>Контроль</th><th>Верификация</th><th>Ответственный</th><th></th></tr></thead>
            <tbody>
              {plans.length ? plans.map((item) => {
                const state = stateByAudit[String(item.audit_id)] || null;
                return (
                <tr key={item.id}>
                  <td>{item.number || `ПКПД #${item.id}`}</td>
                  <td>{audits.find((a) => a.id === item.audit_id)?.title || `Аудит #${item.audit_id}`}</td>
                  <td>{item.status}</td>
                  <td>{state?.corrective_status || '—'}</td>
                  <td>{state?.verification_status || '—'}</td>
                  <td>{item.responsible_name || '—'}</td>
                  <td><button className="btn btn-outline" type="button" onClick={() => exportPdf(item)}>PDF</button></td>
                </tr>
              )}) : <tr><td colSpan={7}>Пока нет планов корректирующих действий.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
