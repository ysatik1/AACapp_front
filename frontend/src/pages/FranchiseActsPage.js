import React, { useEffect, useState } from 'react';
import { auditsApi, franchiseActsApi, getApiErrorMessage } from '../api';

const emptyFinding = {
  description: '',
  requirement_ref: '',
  classification: 'ЗН',
  evidence: '',
  root_cause: '',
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

export default function FranchiseActsPage() {
  const [audits, setAudits] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    audit_id: '',
    act_number: '',
    contract_reference: '',
    date_start: '',
    date_end: '',
    areas: '',
    findings: [{ ...emptyFinding }],
    positive_practices: '',
    summary: '',
    franchisee_ack_name: '',
  });

  const load = async () => {
    try {
      const [a, i] = await Promise.all([auditsApi.list(), franchiseActsApi.list()]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setItems(Array.isArray(i.data) ? i.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateFinding = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      findings: prev.findings.map((f, i) => (i === idx ? { ...f, [field]: value } : f)),
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      await franchiseActsApi.upsert({
        ...form,
        audit_id: Number(form.audit_id),
        areas: form.areas.split('\n').map((x) => x.trim()).filter(Boolean),
        findings: form.findings.filter((f) => f.description.trim()),
        positive_practices: form.positive_practices.split('\n').map((x) => x.trim()).filter(Boolean),
      });
      setForm({
        audit_id: '',
        act_number: '',
        contract_reference: '',
        date_start: '',
        date_end: '',
        areas: '',
        findings: [{ ...emptyFinding }],
        positive_practices: '',
        summary: '',
        franchisee_ack_name: '',
      });
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const downloadPdf = async (row) => {
    try {
      const res = await franchiseActsApi.pdf(row.id);
      saveBlob(res, `franchise_act_${row.act_number || row.id}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-04 · Итоговый акт аудита франчайзи</h1>
        <p>
          Акт рассчитывает индекс соответствия по КН/ЗН/НН, хранит доказательства,
          причины несоответствий и положительные практики.
        </p>
      </div>
      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Новый акт</div></div>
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
                <label className="form-label">Номер акта</label>
                <input className="form-control" value={form.act_number} onChange={(e) => setForm({ ...form, act_number: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Договор / основание</label>
                <input className="form-control" value={form.contract_reference} onChange={(e) => setForm({ ...form, contract_reference: e.target.value })} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Дата начала</label>
                <input type="date" className="form-control" value={form.date_start} onChange={(e) => setForm({ ...form, date_start: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Дата окончания</label>
                <input type="date" className="form-control" value={form.date_end} onChange={(e) => setForm({ ...form, date_end: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Проверяемые области</label>
                <textarea className="form-control" rows={3} value={form.areas} onChange={(e) => setForm({ ...form, areas: e.target.value })} />
              </div>
            </div>
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="card-title">Несоответствия</div>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm((prev) => ({ ...prev, findings: [...prev.findings, { ...emptyFinding }] }))}>Добавить</button>
              </div>
              <div className="card-body" style={{ display: 'grid', gap: 12 }}>
                {form.findings.map((f, idx) => (
                  <div key={idx} className="card" style={{ border: '1px dashed #ddd' }}>
                    <div className="card-body" style={{ display: 'grid', gap: 10 }}>
                      <div className="form-group">
                        <label className="form-label">Описание</label>
                        <textarea className="form-control" rows={2} value={f.description} onChange={(e) => updateFinding(idx, 'description', e.target.value)} />
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">Требование / ссылка</label>
                          <input className="form-control" value={f.requirement_ref} onChange={(e) => updateFinding(idx, 'requirement_ref', e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Класс</label>
                          <select className="form-control" value={f.classification} onChange={(e) => updateFinding(idx, 'classification', e.target.value)}>
                            <option value="КН">КН</option>
                            <option value="ЗН">ЗН</option>
                            <option value="НН">НН</option>
                          </select>
                        </div>
                      </div>
                      <div className="form-row">
                        <div className="form-group">
                          <label className="form-label">Доказательства</label>
                          <input className="form-control" value={f.evidence} onChange={(e) => updateFinding(idx, 'evidence', e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Причина</label>
                          <input className="form-control" value={f.root_cause} onChange={(e) => updateFinding(idx, 'root_cause', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Положительные практики</label>
                <textarea className="form-control" rows={4} value={form.positive_practices} onChange={(e) => setForm({ ...form, positive_practices: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Итоги и выводы</label>
                <textarea className="form-control" rows={4} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">ФИО представителя франчайзи (ознакомлен)</label>
              <input className="form-control" value={form.franchisee_ack_name} onChange={(e) => setForm({ ...form, franchisee_ack_name: e.target.value })} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-primary">Сохранить акт</button></div>
          </form>
        </div>
      </div>
      <div className="card">
        <div className="card-header"><div className="card-title">Реестр актов</div></div>
        <div className="card-body table-wrap">
          <table>
            <thead><tr><th>Акт</th><th>Аудит</th><th>ИС</th><th>Оценка</th><th>КН/ЗН/НН</th><th></th></tr></thead>
            <tbody>
              {items.length ? items.map((i) => (
                <tr key={i.id}>
                  <td>{i.act_number}</td>
                  <td>{i.audit?.title || '—'}</td>
                  <td>{i.compliance_index}</td>
                  <td>{i.rating_band}</td>
                  <td>{i.critical_count}/{i.significant_count}/{i.minor_count}</td>
                  <td><button type="button" className="btn btn-outline btn-sm" onClick={() => downloadPdf(i)}>PDF</button></td>
                </tr>
              )) : <tr><td colSpan={6}>Пока нет актов.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
