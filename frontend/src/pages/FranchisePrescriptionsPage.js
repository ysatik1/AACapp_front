import React, { useEffect, useMemo, useState } from 'react';
import {
  auditsApi,
  franchiseActsApi,
  franchisePrescriptionsApi,
  getApiErrorMessage,
} from '../api';

const emptyItem = {
  finding: '',
  requirement_ref: '',
  required_action: '',
  responsible: '',
  deadline: '',
  evidence: '',
  classification: 'ЗН',
  franchisee_report_text: '',
  franchisee_report_at: '',
  franchisee_evidence: '',
  verification_method: '',
  verification_result: '',
  verified_at: '',
  verified_by_name: '',
  warning_stage: 'none',
  warning_sent_at: '',
  escalation_comment: '',
  status: 'open',
};

const STATUS_LABELS = {
  open: 'Открыто',
  awaiting_report: 'Ожидается отчёт',
  on_verification: 'На верификации',
  partially_verified: 'Частично верифицировано',
  overdue: 'Просрочено',
  closed: 'Закрыто',
};

const ESCALATION_LABELS = {
  none: 'Нет',
  first_warning: 'Первое предупреждение',
  second_warning: 'Второе предупреждение',
  rights_limited: 'Ограничение прав',
  suspension: 'Приостановление договора',
  termination: 'Расторжение договора',
};

function toDate(value) {
  return value ? String(value).slice(0, 10) : '';
}

function normalizeItem(item = {}) {
  return {
    ...emptyItem,
    ...item,
    deadline: toDate(item.deadline),
    franchisee_report_at: toDate(item.franchisee_report_at),
    verified_at: toDate(item.verified_at),
    warning_sent_at: toDate(item.warning_sent_at),
  };
}

export default function FranchisePrescriptionsPage() {
  const [audits, setAudits] = useState([]);
  const [acts, setActs] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    audit_id: '',
    act_id: '',
    number: '',
    status: 'open',
    due_date: '',
    items: [{ ...emptyItem }],
    verification_note: '',
    escalation_stage: 'none',
  });

  const load = async () => {
    try {
      const [a, actsRes, p] = await Promise.all([
        auditsApi.list(),
        franchiseActsApi.list(),
        franchisePrescriptionsApi.list(),
      ]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setActs(Array.isArray(actsRes.data) ? actsRes.data : []);
      setItems(Array.isArray(p.data) ? p.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filteredActs = useMemo(
    () => acts.filter((a) => !form.audit_id || String(a.audit?.id || '') === String(form.audit_id)),
    [acts, form.audit_id]
  );

  const resetForm = () => {
    setEditingId(null);
    setForm({
      audit_id: '',
      act_id: '',
      number: '',
      status: 'open',
      due_date: '',
      items: [{ ...emptyItem }],
      verification_note: '',
      escalation_stage: 'none',
    });
  };

  const editItem = (row) => {
    setEditingId(row.id);
    setForm({
      audit_id: String(row.audit?.id || ''),
      act_id: row.act_id ? String(row.act_id) : '',
      number: row.number || '',
      status: row.status || 'open',
      due_date: toDate(row.due_date),
      items: (row.items || []).map(normalizeItem),
      verification_note: row.verification_note || '',
      escalation_stage: row.escalation_stage || 'none',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [field]: value } : it)),
    }));
  };

  const removeItem = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length === 1 ? prev.items : prev.items.filter((_, i) => i !== idx),
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await franchisePrescriptionsApi.upsert({
        ...form,
        audit_id: Number(form.audit_id),
        act_id: form.act_id ? Number(form.act_id) : null,
        items: form.items
          .map((x) => ({
            ...x,
            deadline: x.deadline || null,
            franchisee_report_at: x.franchisee_report_at || null,
            verified_at: x.verified_at || null,
            warning_sent_at: x.warning_sent_at || null,
          }))
          .filter((x) => x.finding || x.required_action || x.franchisee_report_text),
      });
      resetForm();
      await load();
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-05 · Корректирующее предписание</h1>
        <p>
          Здесь теперь ведётся полный цикл по регламенту: пункты КН/ЗН, отчёт франчайзи
          об устранении, доказательства, верификация, предупреждения, эскалация и закрытие.
        </p>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div
          className="card-header"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div className="card-title">
            {editingId ? 'Редактирование предписания' : 'Новое предписание'}
          </div>
          {editingId ? (
            <button type="button" className="btn btn-outline" onClick={resetForm}>
              Новое предписание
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
                  onChange={(e) => setForm({ ...form, audit_id: e.target.value, act_id: '' })}
                  required
                >
                  <option value="">Выберите аудит</option>
                  {audits.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Акт</label>
                <select
                  className="form-control"
                  value={form.act_id}
                  onChange={(e) => setForm({ ...form, act_id: e.target.value })}
                >
                  <option value="">Не выбран</option>
                  {filteredActs.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.act_number}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Номер предписания</label>
                <input
                  className="form-control"
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: e.target.value })}
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Общий статус</label>
                <select
                  className="form-control"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="open">Открыто</option>
                  <option value="awaiting_report">Ожидается отчёт</option>
                  <option value="on_verification">На верификации</option>
                  <option value="partially_verified">Частично верифицировано</option>
                  <option value="overdue">Просрочено</option>
                  <option value="closed">Закрыто</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Общий срок</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.due_date}
                  onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Стадия эскалации</label>
                <select
                  className="form-control"
                  value={form.escalation_stage}
                  onChange={(e) => setForm({ ...form, escalation_stage: e.target.value })}
                >
                  <option value="none">Нет</option>
                  <option value="first_warning">Первое предупреждение</option>
                  <option value="second_warning">Второе предупреждение</option>
                  <option value="rights_limited">Ограничение прав</option>
                  <option value="suspension">Приостановление договора</option>
                  <option value="termination">Расторжение договора</option>
                </select>
              </div>
            </div>

            <div className="card">
              <div
                className="card-header"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div className="card-title">Пункты предписания</div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, items: [...prev.items, { ...emptyItem }] }))
                  }
                >
                  Добавить пункт
                </button>
              </div>

              <div className="card-body" style={{ display: 'grid', gap: 14 }}>
                {form.items.map((it, idx) => (
                  <div key={idx} className="card" style={{ border: '1px dashed #d0d5dd' }}>
                    <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 12,
                        }}
                      >
                        <div className="card-title">Пункт #{idx + 1}</div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => removeItem(idx)}
                        >
                          Удалить
                        </button>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">Несоответствие</label>
                          <textarea
                            className="form-control"
                            rows={2}
                            value={it.finding}
                            onChange={(e) => updateItem(idx, 'finding', e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Ссылка на требование</label>
                          <input
                            className="form-control"
                            value={it.requirement_ref}
                            onChange={(e) => updateItem(idx, 'requirement_ref', e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">Требуемое действие</label>
                          <input
                            className="form-control"
                            value={it.required_action}
                            onChange={(e) => updateItem(idx, 'required_action', e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Ответственный</label>
                          <input
                            className="form-control"
                            value={it.responsible}
                            onChange={(e) => updateItem(idx, 'responsible', e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Класс</label>
                          <select
                            className="form-control"
                            value={it.classification}
                            onChange={(e) => updateItem(idx, 'classification', e.target.value)}
                          >
                            <option value="КН">КН</option>
                            <option value="ЗН">ЗН</option>
                            <option value="НН">НН</option>
                          </select>
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">Срок исполнения</label>
                          <input
                            type="date"
                            className="form-control"
                            value={it.deadline}
                            onChange={(e) => updateItem(idx, 'deadline', e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Базовые доказательства</label>
                          <input
                            className="form-control"
                            value={it.evidence}
                            onChange={(e) => updateItem(idx, 'evidence', e.target.value)}
                          />
                        </div>

                        <div className="form-group">
                          <label className="form-label">Статус пункта</label>
                          <select
                            className="form-control"
                            value={it.status}
                            onChange={(e) => updateItem(idx, 'status', e.target.value)}
                          >
                            <option value="open">Открыт</option>
                            <option value="awaiting_report">Ждём отчёт</option>
                            <option value="on_verification">На верификации</option>
                            <option value="overdue">Просрочен</option>
                            <option value="closed">Закрыт</option>
                          </select>
                        </div>
                      </div>

                      <div className="card" style={{ background: '#fafafa' }}>
                        <div className="card-header">
                          <div className="card-title">Отчёт франчайзи об устранении</div>
                        </div>
                        <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                          <div className="form-row">
                            <div className="form-group">
                              <label className="form-label">Дата отчёта</label>
                              <input
                                type="date"
                                className="form-control"
                                value={it.franchisee_report_at}
                                onChange={(e) =>
                                  updateItem(idx, 'franchisee_report_at', e.target.value)
                                }
                              />
                            </div>

                            <div className="form-group">
                              <label className="form-label">Доказательства франчайзи</label>
                              <input
                                className="form-control"
                                value={it.franchisee_evidence}
                                onChange={(e) =>
                                  updateItem(idx, 'franchisee_evidence', e.target.value)
                                }
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label className="form-label">Комментарий франчайзи</label>
                            <textarea
                              className="form-control"
                              rows={2}
                              value={it.franchisee_report_text}
                              onChange={(e) =>
                                updateItem(idx, 'franchisee_report_text', e.target.value)
                              }
                            />
                          </div>
                        </div>
                      </div>

                      <div className="card" style={{ background: '#fbfcfe' }}>
                        <div className="card-header">
                          <div className="card-title">Верификация</div>
                        </div>
                        <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                          <div className="form-row">
                            <div className="form-group">
                              <label className="form-label">Метод</label>
                              <select
                                className="form-control"
                                value={it.verification_method}
                                onChange={(e) =>
                                  updateItem(idx, 'verification_method', e.target.value)
                                }
                              >
                                <option value="">Не выбран</option>
                                <option value="documentary">Документарная</option>
                                <option value="onsite">Выездная</option>
                              </select>
                            </div>

                            <div className="form-group">
                              <label className="form-label">Результат</label>
                              <select
                                className="form-control"
                                value={it.verification_result}
                                onChange={(e) =>
                                  updateItem(idx, 'verification_result', e.target.value)
                                }
                              >
                                <option value="">Не выбран</option>
                                <option value="pending">Ожидает проверки</option>
                                <option value="verified">Устранено</option>
                                <option value="partial">Устранено частично</option>
                                <option value="rejected">Не устранено</option>
                              </select>
                            </div>

                            <div className="form-group">
                              <label className="form-label">Дата верификации</label>
                              <input
                                type="date"
                                className="form-control"
                                value={it.verified_at}
                                onChange={(e) => updateItem(idx, 'verified_at', e.target.value)}
                              />
                            </div>

                            <div className="form-group">
                              <label className="form-label">Проверил</label>
                              <input
                                className="form-control"
                                value={it.verified_by_name}
                                onChange={(e) =>
                                  updateItem(idx, 'verified_by_name', e.target.value)
                                }
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="card" style={{ background: '#fffaf7' }}>
                        <div className="card-header">
                          <div className="card-title">Эскалация</div>
                        </div>
                        <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                          <div className="form-row">
                            <div className="form-group">
                              <label className="form-label">Стадия предупреждения</label>
                              <select
                                className="form-control"
                                value={it.warning_stage}
                                onChange={(e) => updateItem(idx, 'warning_stage', e.target.value)}
                              >
                                <option value="none">Нет</option>
                                <option value="first_warning">Первое предупреждение</option>
                                <option value="second_warning">Второе предупреждение</option>
                                <option value="rights_limited">Ограничение прав</option>
                                <option value="suspension">Приостановление договора</option>
                                <option value="termination">Расторжение договора</option>
                              </select>
                            </div>

                            <div className="form-group">
                              <label className="form-label">Дата уведомления</label>
                              <input
                                type="date"
                                className="form-control"
                                value={it.warning_sent_at}
                                onChange={(e) =>
                                  updateItem(idx, 'warning_sent_at', e.target.value)
                                }
                              />
                            </div>
                          </div>

                          <div className="form-group">
                            <label className="form-label">Комментарий по эскалации</label>
                            <textarea
                              className="form-control"
                              rows={2}
                              value={it.escalation_comment}
                              onChange={(e) =>
                                updateItem(idx, 'escalation_comment', e.target.value)
                              }
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Общий комментарий по верификации</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.verification_note}
                onChange={(e) => setForm({ ...form, verification_note: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button className="btn btn-primary" disabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить предписание'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Реестр предписаний</div>
        </div>
        <div className="card-body table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Номер</th>
                <th>Аудит</th>
                <th>Статус</th>
                <th>Эскалация</th>
                <th>Срок</th>
                <th>Итог</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.length ? (
                items.map((i) => (
                  <tr key={i.id}>
                    <td>{i.number || '—'}</td>
                    <td>{i.audit?.title || '—'}</td>
                    <td>{STATUS_LABELS[i.status] || i.status}</td>
                    <td>{ESCALATION_LABELS[i.escalation_stage] || i.escalation_stage}</td>
                    <td>{toDate(i.due_date) || '—'}</td>
                    <td>
                      {i.summary?.verified_items || 0} / {i.summary?.strict_items || 0} закрыто
                    </td>
                    <td>
                      <button className="btn btn-outline btn-sm" onClick={() => editItem(i)}>
                        Открыть
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7}>Пока нет предписаний.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}