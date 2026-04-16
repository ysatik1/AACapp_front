import React, { useEffect, useState } from "react";
import { auditReportsApi, auditsApi, getApiErrorMessage, outgoingEmailsApi } from "../api";

export default function AuditReportsPage() {
  const [audits, setAudits] = useState([]);
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ audit_id: '', report_number: '', audit_number: '', basis: '', enterprise_name: '', enterprise_address: '', site_address: '', executive_name: '', audit_scope: '', conclusion: '', supplier_qualification: '', recommendations: '', key_risks: '', sign_auditor: '', sign_company: '', approved_by: '' });

  const load = async () => {
    setError('');
    const [aRes, rRes] = await Promise.allSettled([auditsApi.list(), auditReportsApi.list()]);
    const messages = [];

    if (aRes.status === 'fulfilled') {
      setAudits(Array.isArray(aRes.value.data) ? aRes.value.data : []);
    } else {
      setAudits([]);
      messages.push(`Аудиты: ${getApiErrorMessage(aRes.reason)}`);
    }

    if (rRes.status === 'fulfilled') {
      setReports(Array.isArray(rRes.value.data) ? rRes.value.data : []);
    } else {
      setReports([]);
      messages.push(`Отчёты: ${getApiErrorMessage(rRes.reason)}`);
    }

    if (messages.length) setError(messages.join(' · '));
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await auditReportsApi.upsert({ ...form, audit_id: Number(form.audit_id), conformity_summary: [], findings_summary: [], attachments: [] });
      setForm(prev => ({ ...prev, report_number: '' }));
      load();
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    }
  };

  const queue = async (id, target) => {
    try {
      await outgoingEmailsApi.queueReport(id, target);
      alert(target === 'object' ? 'Отчёт поставлен в очередь на отправку объекту.' : 'Отчёт поставлен в очередь на отправку заказчику.');
    } catch (e) {
      alert(getApiErrorMessage(e));
    }
  };

  return <div>
    <div className="page-header"><h1>Отчёты по результатам аудита</h1><p>Отчёт выделен в самостоятельную сущность и повторяет структуру формы Ф-АУД-03. Также отсюда можно направить отчёт объекту и заказчику.</p></div>
    {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
    <div className="card" style={{ marginBottom: 16 }}><div className="card-header"><div className="card-title">Сформировать / обновить отчёт</div></div><div className="card-body"><form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
      <div className="form-row"><div className="form-group"><label className="form-label">Аудит</label><select className="form-control" value={form.audit_id} onChange={e=>setForm({ ...form, audit_id: e.target.value })} required><option value="">Выберите аудит</option>{audits.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></div><div className="form-group"><label className="form-label">Номер отчёта</label><input className="form-control" value={form.report_number} onChange={e=>setForm({ ...form, report_number: e.target.value })} required /></div><div className="form-group"><label className="form-label">Номер аудита</label><input className="form-control" value={form.audit_number} onChange={e=>setForm({ ...form, audit_number: e.target.value })} /></div></div>
      <div className="form-row"><div className="form-group"><label className="form-label">Основание</label><input className="form-control" value={form.basis} onChange={e=>setForm({ ...form, basis: e.target.value })} /></div><div className="form-group"><label className="form-label">Предприятие</label><input className="form-control" value={form.enterprise_name} onChange={e=>setForm({ ...form, enterprise_name: e.target.value })} /></div></div>
      <div className="form-row"><div className="form-group"><label className="form-label">Адрес предприятия</label><input className="form-control" value={form.enterprise_address} onChange={e=>setForm({ ...form, enterprise_address: e.target.value })} /></div><div className="form-group"><label className="form-label">Адрес площадки</label><input className="form-control" value={form.site_address} onChange={e=>setForm({ ...form, site_address: e.target.value })} /></div></div>
      <div className="form-row"><div className="form-group"><label className="form-label">Руководитель</label><input className="form-control" value={form.executive_name} onChange={e=>setForm({ ...form, executive_name: e.target.value })} /></div><div className="form-group"><label className="form-label">Квалификация поставщика</label><input className="form-control" value={form.supplier_qualification} onChange={e=>setForm({ ...form, supplier_qualification: e.target.value })} /></div></div>
      <div className="form-group"><label className="form-label">Область аудита</label><textarea className="form-control" rows={3} value={form.audit_scope} onChange={e=>setForm({ ...form, audit_scope: e.target.value })} /></div>
      <div className="form-row"><div className="form-group"><label className="form-label">Заключение</label><textarea className="form-control" rows={4} value={form.conclusion} onChange={e=>setForm({ ...form, conclusion: e.target.value })} /></div><div className="form-group"><label className="form-label">Ключевые риски</label><textarea className="form-control" rows={4} value={form.key_risks} onChange={e=>setForm({ ...form, key_risks: e.target.value })} /></div></div>
      <div className="form-group"><label className="form-label">Рекомендации</label><textarea className="form-control" rows={3} value={form.recommendations} onChange={e=>setForm({ ...form, recommendations: e.target.value })} /></div>
      <div className="form-row"><div className="form-group"><label className="form-label">Подпись аудитора</label><input className="form-control" value={form.sign_auditor} onChange={e=>setForm({ ...form, sign_auditor: e.target.value })} /></div><div className="form-group"><label className="form-label">Подпись предприятия</label><input className="form-control" value={form.sign_company} onChange={e=>setForm({ ...form, sign_company: e.target.value })} /></div><div className="form-group"><label className="form-label">Утверждено</label><input className="form-control" value={form.approved_by} onChange={e=>setForm({ ...form, approved_by: e.target.value })} /></div></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-primary" type="submit">Сохранить отчёт</button></div>
    </form></div></div>
    <div className="card"><div className="card-header"><div className="card-title">Сохранённые отчёты</div></div><div className="card-body">{reports.map(item => <div key={item.id} style={{ borderBottom: '1px solid #eee', padding: '12px 0' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}><div><div style={{ fontWeight: 700 }}>{item.report_number} · аудит #{item.audit_id}</div><div style={{ fontSize: 13, color: '#666' }}>{item.enterprise_name || 'Предприятие не указано'} · {item.site_address || 'Площадка не указана'}</div></div><div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn btn-outline btn-sm" onClick={() => queue(item.id, 'object')}>Направить объекту</button><button className="btn btn-outline btn-sm" onClick={() => queue(item.id, 'customer')}>Направить заказчику</button></div></div><div style={{ marginTop: 8 }}>{item.conclusion || 'Заключение не заполнено'}</div></div>)}</div></div>
  </div>;
}
