import React, { useEffect, useMemo, useState } from 'react';
import {
  auditsApi,
  procedureWorkflowApi,
  getApiErrorMessage,
} from '../api';

const DISAGREEMENT_OPTIONS = [
  { value: 'none', label: 'Нет разногласий' },
  { value: 'open', label: 'Есть разногласия' },
  { value: 'resolved', label: 'Разногласия урегулированы' },
];

const EVIDENCE_OPTIONS = [
  { value: 'not_requested', label: 'Не запрашивались' },
  { value: 'pending', label: 'Ожидаются' },
  { value: 'received', label: 'Получены' },
  { value: 'rejected', label: 'Отклонены' },
  { value: 'accepted', label: 'Приняты' },
];

const CLOSURE_OPTIONS = [
  { value: 'draft', label: 'Черновик' },
  { value: 'ready_for_closure', label: 'Готово к закрытию' },
  { value: 'closed', label: 'Формально закрыто' },
];

function toDateInput(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

const emptyForm = {
  disagreement_status: 'none',
  disagreement_comment: '',
  disagreement_due_date: '',
  evidence_status: 'not_requested',
  evidence_comment: '',
  evidence_verified: false,
  closure_status: 'draft',
  closing_basis: '',
  closure_recommendation: '',
  notified_object_at: '',
  closing_meeting_at: '',
  formally_closed_at: '',
};

export default function ProcedureWorkflowPage() {
  const [audits, setAudits] = useState([]);
  const [selectedAuditId, setSelectedAuditId] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [loadingAudits, setLoadingAudits] = useState(true);
  const [loadingState, setLoadingState] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadAudits = async () => {
      setLoadingAudits(true);
      setError('');
      try {
        const res = await auditsApi.list();
        const items = Array.isArray(res?.data) ? res.data : [];
        if (!active) return;
        setAudits(items);
        if (!selectedAuditId && items.length) {
          setSelectedAuditId(String(items[0].id));
        }
      } catch (e) {
        if (!active) return;
        setError(getApiErrorMessage(e));
      } finally {
        if (active) setLoadingAudits(false);
      }
    };

    loadAudits();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadWorkflow = async () => {
      if (!selectedAuditId) {
        setForm(emptyForm);
        return;
      }

      setLoadingState(true);
      setError('');
      setBanner('');

      try {
        const res = await procedureWorkflowApi.getByAudit(selectedAuditId);
        const data = res?.data || {};

        if (!active) return;

        setForm({
          disagreement_status: data.disagreement_status || 'none',
          disagreement_comment: data.disagreement_comment || '',
          disagreement_due_date: toDateInput(data.disagreement_due_date),
          evidence_status: data.evidence_status || 'not_requested',
          evidence_comment: data.evidence_comment || '',
          evidence_verified: Boolean(data.evidence_verified),
          closure_status: data.closure_status || 'draft',
          closing_basis: data.closing_basis || '',
          closure_recommendation: data.closure_recommendation || '',
          notified_object_at: toDateInput(data.notified_object_at),
          closing_meeting_at: toDateInput(data.closing_meeting_at),
          formally_closed_at: toDateInput(data.formally_closed_at),
        });
      } catch (e) {
        if (!active) return;
        const message = getApiErrorMessage(e);
        if (message && !/404|not found/i.test(message)) {
          setError(message);
        }
        setForm(emptyForm);
      } finally {
        if (active) setLoadingState(false);
      }
    };

    loadWorkflow();

    return () => {
      active = false;
    };
  }, [selectedAuditId]);

  const selectedAudit = useMemo(
    () => audits.find((a) => String(a.id) === String(selectedAuditId)),
    [audits, selectedAuditId]
  );

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedAuditId) {
      setError('Сначала выбери аудит');
      return;
    }

    setSaving(true);
    setError('');
    setBanner('');

    try {
      await procedureWorkflowApi.saveByAudit(selectedAuditId, {
        ...form,
        disagreement_due_date: form.disagreement_due_date || null,
        notified_object_at: form.notified_object_at || null,
        closing_meeting_at: form.closing_meeting_at || null,
        formally_closed_at: form.formally_closed_at || null,
      });
      setBanner('Контур формального закрытия сохранён');
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header" style={{ marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>Формальное закрытие</h1>
          <p style={{ margin: '8px 0 0', color: '#666' }}>
            Разногласия, доказательства, верификация и основание закрытия аудита.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="form-row">
          <div className="form-group" style={{ maxWidth: 520 }}>
            <label className="form-label">Аудит</label>
            <select
              className="form-control"
              value={selectedAuditId}
              onChange={(e) => setSelectedAuditId(e.target.value)}
              disabled={loadingAudits}
            >
              <option value="">{loadingAudits ? 'Загрузка...' : 'Выберите аудит'}</option>
              {audits.map((audit) => (
                <option key={audit.id} value={audit.id}>
                  #{audit.id} — {audit.title || audit.name || 'Без названия'}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ minWidth: 240 }}>
            <label className="form-label">Текущий статус аудита</label>
            <input
              className="form-control"
              disabled
              value={selectedAudit?.status || '—'}
            />
          </div>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      ) : null}

      {banner ? (
        <div className="alert alert-success" style={{ marginBottom: 16 }}>
          {banner}
        </div>
      ) : null}

      <form onSubmit={handleSave} className="card">
        {loadingState ? (
          <div style={{ padding: 24 }}>Загрузка состояния процедуры...</div>
        ) : (
          <>
            <h3 style={{ marginTop: 0 }}>Разногласия</h3>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Статус разногласий</label>
                <select
                  className="form-control"
                  value={form.disagreement_status}
                  onChange={(e) =>
                    handleChange('disagreement_status', e.target.value)
                  }
                >
                  {DISAGREEMENT_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Срок рассмотрения</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.disagreement_due_date}
                  onChange={(e) =>
                    handleChange('disagreement_due_date', e.target.value)
                  }
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Комментарий по разногласиям</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.disagreement_comment}
                onChange={(e) =>
                  handleChange('disagreement_comment', e.target.value)
                }
              />
            </div>

            <h3>Доказательства исполнения</h3>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Статус доказательств</label>
                <select
                  className="form-control"
                  value={form.evidence_status}
                  onChange={(e) => handleChange('evidence_status', e.target.value)}
                >
                  {EVIDENCE_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'end' }}>
                <label
                  className="form-label"
                  style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10 }}
                >
                  <input
                    type="checkbox"
                    checked={form.evidence_verified}
                    onChange={(e) =>
                      handleChange('evidence_verified', e.target.checked)
                    }
                  />
                  Доказательства верифицированы
                </label>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Комментарий по доказательствам</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.evidence_comment}
                onChange={(e) => handleChange('evidence_comment', e.target.value)}
              />
            </div>

            <h3>Формальное закрытие</h3>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Статус закрытия</label>
                <select
                  className="form-control"
                  value={form.closure_status}
                  onChange={(e) => handleChange('closure_status', e.target.value)}
                >
                  {CLOSURE_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Дата уведомления объекта</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.notified_object_at}
                  onChange={(e) =>
                    handleChange('notified_object_at', e.target.value)
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Дата итогового совещания</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.closing_meeting_at}
                  onChange={(e) =>
                    handleChange('closing_meeting_at', e.target.value)
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Дата формального закрытия</label>
                <input
                  type="date"
                  className="form-control"
                  value={form.formally_closed_at}
                  onChange={(e) =>
                    handleChange('formally_closed_at', e.target.value)
                  }
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Основание закрытия</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.closing_basis}
                onChange={(e) => handleChange('closing_basis', e.target.value)}
                placeholder="Например: отчёт направлен заказчику, ПКПД принят, контроль передан заказчику"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Рекомендация по закрытию</label>
              <textarea
                className="form-control"
                rows={3}
                value={form.closure_recommendation}
                onChange={(e) =>
                  handleChange('closure_recommendation', e.target.value)
                }
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Сохранение...' : 'Сохранить'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}