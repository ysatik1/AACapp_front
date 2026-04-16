import React, { useEffect, useMemo, useState } from "react";
import { auditPlansApi, companiesApi, getApiErrorMessage } from "../api";

function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

const emptyItem = {
  audit_type: "",
  audit_object: "",
  object_category: "",
  criticality: "medium",
  audit_goal: "",
  planned_month: "",
  planned_duration_days: "",
  audited_company_id: "",
};

const createEmptyForm = () => ({
  number: `Ф-АУД-01/${new Date().getFullYear()}`,
  year: new Date().getFullYear(),
  status: "draft",
  approved_at: "",
  customer_responsible: "",
  comment: "",
  items: [{ ...emptyItem }],
});

function toDateInput(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

export default function AuditPlansPage() {
  const [plans, setPlans] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(createEmptyForm());

  const load = async () => {
    try {
      const [pRes, cRes] = await Promise.all([auditPlansApi.list(), companiesApi.list()]);
      setPlans(Array.isArray(pRes.data) ? pRes.data : []);
      setCompanies(Array.isArray(cRes.data) ? cRes.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const reset = () => {
    setEditingId(null);
    setForm(createEmptyForm());
    setError("");
  };

  const updateItem = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, [field]: value } : it)),
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        year: Number(form.year),
        items: form.items.map((x) => ({
          ...x,
          planned_duration_days: x.planned_duration_days ? Number(x.planned_duration_days) : null,
          audited_company_id: x.audited_company_id ? Number(x.audited_company_id) : null,
        })),
      };
      if (editingId) {
        await auditPlansApi.update(editingId, payload);
      } else {
        await auditPlansApi.create(payload);
      }
      reset();
      await load();
    } catch (e2) {
      setError(getApiErrorMessage(e2));
    } finally {
      setSaving(false);
    }
  };

  const exportPdf = async (plan) => {
    try {
      const res = await auditPlansApi.pdf(plan.id);
      downloadBlob(res.data, `${plan.number || `audit_plan_${plan.id}`}.pdf`);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const startEdit = (plan) => {
    setEditingId(plan.id);
    setForm({
      number: plan.number || "",
      year: plan.year || new Date().getFullYear(),
      status: plan.status || "draft",
      approved_at: toDateInput(plan.approved_at),
      customer_responsible: plan.customer_responsible || "",
      comment: plan.comment || "",
      items: (plan.items || []).length
        ? plan.items.map((item) => ({
            audit_type: item.audit_type || "",
            audit_object: item.audit_object || "",
            object_category: item.object_category || "",
            criticality: item.criticality || "medium",
            audit_goal: item.audit_goal || "",
            planned_month: item.planned_month || "",
            planned_duration_days: item.planned_duration_days || "",
            audited_company_id: item.audited_company_id ? String(item.audited_company_id) : "",
          }))
        : [{ ...emptyItem }],
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totals = useMemo(() => {
    const totalItems = plans.reduce((acc, plan) => acc + (plan.items?.length || 0), 0);
    const approved = plans.filter((x) => x.status === "approved").length;
    return { totalItems, approved };
  }, [plans]);

  return (
    <div>
      <div className="page-header">
        <h1>Ф-АУД-01 · Годовой план аудиторской деятельности</h1>
        <p>Документарная форма плана-графика: год, утверждение, ответственный и перечень аудитов с критичностью, целью и длительностью.</p>
      </div>

      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-card"><div className="kpi-label">Планов</div><div className="kpi-value">{plans.length}</div></div>
        <div className="kpi-card"><div className="kpi-label">Утверждено</div><div className="kpi-value">{totals.approved}</div></div>
        <div className="kpi-card"><div className="kpi-label">Строк в плане</div><div className="kpi-value">{totals.totalItems}</div></div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div className="card-title">{editingId ? "Редактирование плана" : "Новый план"}</div>
          {editingId ? <button className="btn btn-outline" type="button" onClick={reset}>Новый документ</button> : null}
        </div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Номер плана</label><input className="form-control" value={form.number} onChange={e => setForm({ ...form, number: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Год</label><input className="form-control" type="number" value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Статус</label><select className="form-control" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="draft">Черновик</option><option value="approved">Утвержден</option><option value="archived">Архив</option></select></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Дата утверждения</label><input className="form-control" type="date" value={form.approved_at} onChange={e => setForm({ ...form, approved_at: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Ответственный от заказчика</label><input className="form-control" value={form.customer_responsible} onChange={e => setForm({ ...form, customer_responsible: e.target.value })} /></div>
            </div>
            <div className="form-group"><label className="form-label">Комментарий</label><textarea className="form-control" rows={2} value={form.comment} onChange={e => setForm({ ...form, comment: e.target.value })} /></div>

            <div className="card" style={{ border: "1px solid #eee" }}>
              <div className="card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div className="card-title">Перечень аудитов</div>
                <button type="button" className="btn btn-outline" onClick={() => setForm(prev => ({ ...prev, items: [...prev.items, { ...emptyItem }] }))}>Добавить строку</button>
              </div>
              <div className="card-body table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Тип аудита</th>
                      <th>Объект аудита</th>
                      <th>Категория</th>
                      <th>Критичность</th>
                      <th>Цель</th>
                      <th>Месяц</th>
                      <th>Длит., дней</th>
                      <th>Компания</th>
                    </tr>
                  </thead>
                  <tbody>
                    {form.items.map((item, idx) => (
                      <tr key={idx}>
                        <td><input className="form-control" value={item.audit_type} onChange={e => updateItem(idx, "audit_type", e.target.value)} /></td>
                        <td><input className="form-control" value={item.audit_object} onChange={e => updateItem(idx, "audit_object", e.target.value)} /></td>
                        <td><input className="form-control" value={item.object_category} onChange={e => updateItem(idx, "object_category", e.target.value)} /></td>
                        <td><select className="form-control" value={item.criticality} onChange={e => updateItem(idx, "criticality", e.target.value)}><option value="high">Высокая</option><option value="medium">Средняя</option><option value="low">Низкая</option></select></td>
                        <td><input className="form-control" value={item.audit_goal} onChange={e => updateItem(idx, "audit_goal", e.target.value)} /></td>
                        <td><input className="form-control" value={item.planned_month} onChange={e => updateItem(idx, "planned_month", e.target.value)} placeholder="Март" /></td>
                        <td><input className="form-control" value={item.planned_duration_days} onChange={e => updateItem(idx, "planned_duration_days", e.target.value)} /></td>
                        <td><select className="form-control" value={item.audited_company_id} onChange={e => updateItem(idx, "audited_company_id", e.target.value)}><option value="">—</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Сохранение..." : editingId ? "Сохранить план" : "Сформировать план"}</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Реестр планов</div></div>
        <div className="card-body" style={{ display: "grid", gap: 12 }}>
          {plans.map((plan) => (
            <div key={plan.id} className="card" style={{ border: "1px solid #eee" }}>
              <div className="card-body" style={{ display: "grid", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{plan.number} · {plan.year}</div>
                    <div style={{ fontSize: 13, color: "#666" }}>{plan.customer_responsible || "Ответственный не указан"}{plan.approved_at ? ` · утвержден ${new Date(plan.approved_at).toLocaleDateString("ru-RU")}` : ""}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span className={`status-badge ${plan.status}`}>{plan.status}</span>
                    <button className="btn btn-outline" type="button" onClick={() => exportPdf(plan)}>PDF</button>
                    <button className="btn btn-outline" type="button" onClick={() => startEdit(plan)}>Редактировать</button>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Тип</th><th>Объект</th><th>Критичность</th><th>Месяц</th><th>Дней</th></tr></thead>
                    <tbody>
                      {(plan.items || []).map((item) => (
                        <tr key={item.id}><td>{item.audit_type}</td><td>{item.audit_object}</td><td>{item.criticality || "—"}</td><td>{item.planned_month || "—"}</td><td>{item.planned_duration_days || "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
