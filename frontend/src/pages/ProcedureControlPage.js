import React, { useEffect, useMemo, useState } from 'react';
import { auditsApi, getApiErrorMessage, procedureControlApi } from '../api';

const MODE_META = {
  none: {
    title: 'Вариант 1 · Контроль не требуется',
    hint: 'Аудит закрывается после акта сдачи-приёмки при условии, что процедура формально завершена и верификация не требуется.',
  },
  aas: {
    title: 'Вариант 2 · Контроль выполняет ААС',
    hint: 'ААС ведёт реестр ПКПД, собирает доказательства, проводит верификацию и направляет результаты Заказчику. Закрытие — только после подтверждения Заказчика.',
  },
  customer: {
    title: 'Вариант 3 · Контроль выполняет Заказчик',
    hint: 'После акта сдачи-приёмки Заказчик самостоятельно ведёт контроль исполнения и принимает решение о закрытии аудита.',
  },
};

const STATUS_LABELS = {
  program_status: {
    draft: 'Черновик',
    agreed: 'Согласована',
    sent: 'Направлена объекту',
    active: 'Исполняется',
    completed: 'Завершена',
  },
  report_status: {
    draft: 'Черновик',
    issued: 'Выпущен',
    signed: 'Подписан',
    sent_to_customer: 'Направлен Заказчику',
  },
  disagreement_status: {
    none: 'Нет',
    opened: 'Открыты',
    under_review: 'На рассмотрении',
    resolved: 'Урегулированы',
  },
  corrective_status: {
    not_required: 'Не требуется',
    open: 'Открыты',
    in_progress: 'В работе',
    customer_control: 'У Заказчика',
    closed: 'Закрыты',
  },
  verification_status: {
    pending: 'Ожидается',
    in_review: 'Проверяется',
    verified: 'Подтверждено',
    rejected: 'Отклонено',
    not_required: 'Не требуется',
  },
  closing_status: {
    open: 'Открыт',
    ready_to_close: 'Готов к закрытию',
    closed_by_aas: 'Закрыт ААС',
    closed_by_customer: 'Подтверждён Заказчиком',
  },
};

const initialForm = {
  audit_id: '',
  control_mode_snapshot: 'customer',
  program_status: 'draft',
  report_status: 'draft',
  disagreement_status: 'none',
  corrective_status: 'not_required',
  verification_status: 'pending',
  closing_status: 'open',
  conflict_checked: false,
  confidentiality_ack: false,
  kickoff_done: false,
  closing_meeting_done: false,
  object_notified_at: '',
  evidence_verified_at: '',
  customer_acceptance_at: '',
  verified_by_name: '',
  disagreement_note: '',
  closing_note: '',
};

function toDate(v) {
  return v ? String(v).slice(0, 10) : '';
}

function labelOf(group, value) {
  return STATUS_LABELS[group]?.[value] || value || '—';
}

function buildChecklist(form) {
  const result = [
    {
      code: 'object_notified',
      title: 'Проверяемый объект уведомлён',
      done: !!form.object_notified_at,
    },
    {
      code: 'program_ready',
      title: 'Программа согласована / выпущена',
      done: ['agreed', 'sent', 'active', 'completed'].includes(form.program_status),
    },
    {
      code: 'report_ready',
      title: 'Отчёт выпущен',
      done: ['issued', 'signed', 'sent_to_customer'].includes(form.report_status),
    },
    {
      code: 'closing_meeting',
      title: 'Итоговое совещание проведено',
      done: !!form.closing_meeting_done,
    },
    {
      code: 'conflict_checked',
      title: 'Конфликт интересов проверен',
      done: !!form.conflict_checked,
    },
    {
      code: 'confidentiality_ack',
      title: 'Конфиденциальность подтверждена',
      done: !!form.confidentiality_ack,
    },
  ];

  if (form.control_mode_snapshot === 'none') {
    result.push({
      code: 'verification_not_required',
      title: 'Верификация не требуется',
      done: form.verification_status === 'not_required',
    });
  }

  if (form.control_mode_snapshot === 'aas') {
    result.push(
      {
        code: 'corrective_closed',
        title: 'ПКПД закрыты в реестре',
        done: form.corrective_status === 'closed',
      },
      {
        code: 'verification_done',
        title: 'Верификация завершена',
        done: form.verification_status === 'verified',
      },
      {
        code: 'evidence_verified_at',
        title: 'Есть дата верификации',
        done: !!form.evidence_verified_at,
      },
      {
        code: 'customer_acceptance',
        title: 'Есть подтверждение Заказчика',
        done: !!form.customer_acceptance_at,
      }
    );
  }

  if (form.control_mode_snapshot === 'customer') {
    result.push({
      code: 'customer_control_registered',
      title: 'Контроль передан Заказчику',
      done: ['customer_control', 'closed'].includes(form.corrective_status),
    });
  }

  return result;
}

export default function ProcedureControlPage() {
  const [rows, setRows] = useState([]);
  const [audits, setAudits] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingAuditId, setEditingAuditId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    const [rowsRes, auditsRes] = await Promise.allSettled([
      procedureControlApi.list(),
      auditsApi.list(),
    ]);

    const messages = [];

    if (rowsRes.status === 'fulfilled') {
      setRows(Array.isArray(rowsRes.value.data) ? rowsRes.value.data : []);
    } else {
      setRows([]);
      messages.push(`Контур процедуры: ${getApiErrorMessage(rowsRes.reason)}`);
    }

    if (auditsRes.status === 'fulfilled') {
      setAudits(Array.isArray(auditsRes.value.data) ? auditsRes.value.data : []);
    } else {
      setAudits([]);
      messages.push(`Аудиты: ${getApiErrorMessage(auditsRes.reason)}`);
    }

    if (messages.length) setError(messages.join(' · '));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const checklist = useMemo(() => buildChecklist(form), [form]);
  const completedChecks = checklist.filter((x) => x.done).length;
  const modeMeta = MODE_META[form.control_mode_snapshot] || MODE_META.customer;

  const availableAudits = useMemo(() => {
    if (editingAuditId) return audits;
    const used = new Set(rows.map((x) => String(x.audit_id)));
    return audits.filter((a) => !used.has(String(a.id)));
  }, [audits, rows, editingAuditId]);

  const resetForm = () => {
    setEditingAuditId(null);
    setForm(initialForm);
  };

  const startEdit = (row) => {
    setEditingAuditId(row.audit_id);
    setForm({
      audit_id: String(row.audit_id || ''),
      control_mode_snapshot: row.control_mode_snapshot || 'customer',
      program_status: row.program_status || 'draft',
      report_status: row.report_status || 'draft',
      disagreement_status: row.disagreement_status || 'none',
      corrective_status: row.corrective_status || 'not_required',
      verification_status: row.verification_status || 'pending',
      closing_status: row.closing_status || 'open',
      conflict_checked: !!row.conflict_checked,
      confidentiality_ack: !!row.confidentiality_ack,
      kickoff_done: !!row.kickoff_done,
      closing_meeting_done: !!row.closing_meeting_done,
      object_notified_at: toDate(row.object_notified_at),
      evidence_verified_at: toDate(row.evidence_verified_at),
      customer_acceptance_at: toDate(row.customer_acceptance_at),
      verified_by_name: row.verified_by_name || '',
      disagreement_note: row.disagreement_note || '',
      closing_note: row.closing_note || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await procedureControlApi.upsert({
        ...form,
        audit_id: Number(form.audit_id),
      });
      resetForm();
      await load();
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div>Загрузка...</div>;
  }

  return (
    <div>
      <div className="page-header">
        <h1>Контур процедуры ААС</h1>
        <p>
          Фиксирует формальную часть аудита: уведомление, программа, отчёт,
          разногласия, контроль исполнения ПКПД, верификацию и закрытие по выбранному режиму.
        </p>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      <div
        className="card"
        style={{
          marginBottom: 16,
          border: '1px solid #f0d6ce',
          background: 'linear-gradient(180deg, #fffaf8 0%, #fff 100%)',
        }}
      >
        <div className="card-body">
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>{modeMeta.title}</div>
            <div style={{ color: '#667085' }}>{modeMeta.hint}</div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                width: 'fit-content',
                padding: '8px 12px',
                borderRadius: 999,
                background: '#fff0ec',
                color: '#b9382b',
                fontWeight: 700,
                fontSize: 13,
              }}
            >
              Готовность к закрытию: {completedChecks} / {checklist.length}
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div
          className="card-header"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="card-title">
            {editingAuditId ? 'Редактирование контура процедуры' : 'Новый контур процедуры'}
          </div>
          {editingAuditId ? (
            <button type="button" className="btn btn-outline" onClick={resetForm}>
              Новая запись
            </button>
          ) : null}
        </div>

        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 16 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Аудит</label>
                <select
                  className="form-control"
                  value={form.audit_id}
                  onChange={(e) => setForm({ ...form, audit_id: e.target.value })}
                  required
                >
                  <option value="">Выберите аудит...</option>
                  {availableAudits.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Режим контроля</label>
                <select
                  className="form-control"
                  value={form.control_mode_snapshot}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      control_mode_snapshot: e.target.value,
                      closing_status: 'open',
                    })
                  }
                >
                  <option value="none">Контроль не требуется</option>
                  <option value="aas">Контроль ААС</option>
                  <option value="customer">Контроль Заказчика</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Текущий статус закрытия</label>
                <input
                  className="form-control"
                  value={labelOf('closing_status', form.closing_status)}
                  readOnly
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Статус программы</label>
                <select
                  className="form-control"
                  value={form.program_status}
                  onChange={(e) => setForm({ ...form, program_status: e.target.value })}
                >
                  <option value="draft">Черновик</option>
                  <option value="agreed">Согласована</option>
                  <option value="sent">Направлена объекту</option>
                  <option value="active">Исполняется</option>
                  <option value="completed">Завершена</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Статус отчёта</label>
                <select
                  className="form-control"
                  value={form.report_status}
                  onChange={(e) => setForm({ ...form, report_status: e.target.value })}
                >
                  <option value="draft">Черновик</option>
                  <option value="issued">Выпущен</option>
                  <option value="signed">Подписан</option>
                  <option value="sent_to_customer">Направлен Заказчику</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Разногласия</label>
                <select
                  className="form-control"
                  value={form.disagreement_status}
                  onChange={(e) => setForm({ ...form, disagreement_status: e.target.value })}
                >
                  <option value="none">Нет</option>
                  <option value="opened">Открыты</option>
                  <option value="under_review">На рассмотрении</option>
                  <option value="resolved">Урегулированы</option>
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Статус ПКПД</label>
                <select
                  className="form-control"
                  value={form.corrective_status}
                  onChange={(e) => setForm({ ...form, corrective_status: e.target.value })}
                >
                  <option value="not_required">Не требуется</option>
                  <option value="open">Открыты</option>
                  <option value="in_progress">В работе</option>
                  <option value="customer_control">У Заказчика</option>
                  <option value="closed">Закрыты</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Статус верификации</label>
                <select
                  className="form-control"
                  value={form.verification_status}
                  onChange={(e) => setForm({ ...form, verification_status: e.target.value })}
                >
                  <option value="pending">Ожидается</option>
                  <option value="in_review">Проверяется</option>
                  <option value="verified">Подтверждено</option>
                  <option value="rejected">Отклонено</option>
                  <option value="not_required">Не требуется</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Кто верифицировал</label>
                <input
                  className="form-control"
                  value={form.verified_by_name}
                  onChange={(e) => setForm({ ...form, verified_by_name: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Дата уведомления объекта</label>
                <input
                  className="form-control"
                  type="date"
                  value={form.object_notified_at}
                  onChange={(e) => setForm({ ...form, object_notified_at: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Дата верификации</label>
                <input
                  className="form-control"
                  type="date"
                  value={form.evidence_verified_at}
                  onChange={(e) => setForm({ ...form, evidence_verified_at: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Подтверждение Заказчика</label>
                <input
                  className="form-control"
                  type="date"
                  value={form.customer_acceptance_at}
                  onChange={(e) => setForm({ ...form, customer_acceptance_at: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.conflict_checked}
                  onChange={(e) => setForm({ ...form, conflict_checked: e.target.checked })}
                />
                Конфликт интересов проверен
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.confidentiality_ack}
                  onChange={(e) => setForm({ ...form, confidentiality_ack: e.target.checked })}
                />
                Конфиденциальность подтверждена
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.kickoff_done}
                  onChange={(e) => setForm({ ...form, kickoff_done: e.target.checked })}
                />
                Вводное совещание проведено
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.closing_meeting_done}
                  onChange={(e) => setForm({ ...form, closing_meeting_done: e.target.checked })}
                />
                Итоговое совещание проведено
              </label>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 12,
              }}
            >
              {checklist.map((item) => (
                <div
                  key={item.code}
                  style={{
                    border: `1px solid ${item.done ? '#cde7d6' : '#eadfce'}`,
                    background: item.done ? '#f2fbf5' : '#fffaf6',
                    borderRadius: 14,
                    padding: '12px 14px',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: item.done ? '#177245' : '#9a6700',
                    }}
                  >
                    {item.done ? 'готово' : 'ожидается'}
                  </div>
                  <div style={{ fontWeight: 600 }}>{item.title}</div>
                </div>
              ))}
            </div>

            <div className="form-group">
              <label className="form-label">Комментарий по разногласиям</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.disagreement_note}
                onChange={(e) => setForm({ ...form, disagreement_note: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Основание закрытия / комментарий</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.closing_note}
                onChange={(e) => setForm({ ...form, closing_note: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Реестр контуров процедуры</div>
        </div>
        <div className="card-body table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Аудит</th>
                <th>Режим</th>
                <th>Программа</th>
                <th>Отчёт</th>
                <th>ПКПД</th>
                <th>Верификация</th>
                <th>Закрытие</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.audit_title}</div>
                      <div style={{ color: '#667085', fontSize: 12 }}>
                        {row.customer_name || row.auditor_name || '—'}
                      </div>
                    </td>
                    <td>{MODE_META[row.control_mode_snapshot]?.title || row.control_mode_snapshot}</td>
                    <td>{labelOf('program_status', row.program_status)}</td>
                    <td>{labelOf('report_status', row.report_status)}</td>
                    <td>{labelOf('corrective_status', row.corrective_status)}</td>
                    <td>{labelOf('verification_status', row.verification_status)}</td>
                    <td>{labelOf('closing_status', row.closing_status)}</td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(row)}>
                        Открыть
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8}>Пока нет записей по процедуре.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}