import React, { useEffect, useState } from "react";
import { X, Save, ClipboardList } from "lucide-react";
import {
  auditsApi,
  templatesApi,
  usersApi,
  companiesApi,
  auditProgramsApi,
  getApiErrorMessage,
} from "../../api";
import { useAuth } from "../../store/AuthContext";

const STATUS_OPTIONS = [
  { value: "not_started", label: "Не начат" },
  { value: "in_progress", label: "В работе" },
  { value: "ready", label: "Готов к завершению" },
  { value: "completed", label: "Завершён" },
];

const CONTROL_MODES = [
  { value: "none", label: "Контроль не требуется" },
  { value: "aas", label: "Контроль ведёт ААС" },
  { value: "customer", label: "Контроль ведёт заказчик / объект" },
];

function toDateInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export default function AuditUpsertModal({
  mode = "create",
  audit = null,
  onClose,
  onSaved,
}) {
  const { user } = useAuth();
  const isEdit = mode === "edit";
  const isAdmin = user?.role === "admin";
  const isAuditor = user?.role === "auditor";
  const meta = audit?.meta || {};

  const [form, setForm] = useState({
    title: audit?.title || "",
    description: audit?.description || "",
    template_id: audit?.template?.id ? String(audit.template.id) : "",
    auditor_id: audit?.auditor?.id
      ? String(audit.auditor.id)
      : isAuditor
        ? String(user?.id || "")
        : "",
    customer_id: audit?.customer?.id ? String(audit.customer.id) : "",
    scheduled_date: toDateInputValue(audit?.scheduled_date),
    status: audit?.status || "not_started",
    audited_company_id: meta?.audited_company?.id
      ? String(meta.audited_company.id)
      : "",
    customer_company_id: meta?.customer_company?.id
      ? String(meta.customer_company.id)
      : "",
    external_customer_name: meta?.external_customer_name || "",
    site_address: meta?.site_address || "",
    audit_type: meta?.audit_type || "",
    category: meta?.category || "",
    control_mode: meta?.control_mode || "customer",
    audit_basis: meta?.audit_basis || "",
    signature_name: meta?.signature_name || "",
    program_id: meta?.program_id ? String(meta.program_id) : "",
  });

  const [templates, setTemplates] = useState([]);
  const [auditors, setAuditors] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      setLoading(true);
      setError("");

      try {
        const requests = [
          templatesApi.list("published"),
          usersApi.customers(),
          companiesApi.list(),
          auditProgramsApi.list(),
        ];

        if (isAdmin || !isEdit) {
          requests.push(usersApi.auditors());
        }

        const [
          templatesRes,
          customersRes,
          companiesRes,
          programsRes,
          auditorsRes,
        ] = await Promise.all(requests);

        if (!alive) return;

        setTemplates(Array.isArray(templatesRes?.data) ? templatesRes.data : []);
        setCustomers(Array.isArray(customersRes?.data) ? customersRes.data : []);
        setCompanies(Array.isArray(companiesRes?.data) ? companiesRes.data : []);
        setPrograms(Array.isArray(programsRes?.data) ? programsRes.data : []);
        setAuditors(Array.isArray(auditorsRes?.data) ? auditorsRes.data : []);
      } catch (e) {
        if (!alive) return;
        setError(getApiErrorMessage(e));
      } finally {
        if (alive) setLoading(false);
      }
    };

    load();

    return () => {
      alive = false;
    };
  }, [isAdmin, isEdit]);

  const auditorLocked = isAuditor && !isAdmin;
  const customerLocked = isEdit && !isAdmin;
  const templateLocked = isEdit;

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      if (!form.title.trim()) {
        throw new Error("Укажи название аудита");
      }
      if (!isEdit && !form.template_id) {
        throw new Error("Выбери шаблон");
      }
      if (!form.auditor_id) {
        throw new Error("Выбери аудитора");
      }

      const payload = {
        title: form.title,
        description: form.description,
        scheduled_date: form.scheduled_date || null,
        audited_company_id: form.audited_company_id
          ? Number(form.audited_company_id)
          : null,
        customer_company_id: form.customer_company_id
          ? Number(form.customer_company_id)
          : null,
        external_customer_name: form.external_customer_name || null,
        site_address: form.site_address || null,
        audit_type: form.audit_type || null,
        category: form.category || null,
        control_mode: form.control_mode || "customer",
        audit_basis: form.audit_basis || null,
        signature_name: form.signature_name || null,
        program_id: form.program_id ? Number(form.program_id) : null,
      };

      if (isEdit) {
        payload.status = form.status;

        if (isAdmin) {
          payload.auditor_id = Number(form.auditor_id);
          payload.customer_id = form.customer_id
            ? Number(form.customer_id)
            : null;
        }

        await auditsApi.update(audit.id, payload);
      } else {
        await auditsApi.create({
          ...payload,
          template_id: Number(form.template_id),
          auditor_id: Number(form.auditor_id),
          customer_id: form.customer_id ? Number(form.customer_id) : null,
        });
      }

      onSaved?.();
    } catch (e2) {
      setError(getApiErrorMessage(e2) || e2.message || "Не удалось сохранить аудит");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-overlay audit-upsert-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="modal audit-upsert-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 1040, width: "min(1040px, calc(100vw - 24px))" }}>
        <div className="modal-header">
          <div
            className="modal-title"
            style={{ display: "flex", alignItems: "center", gap: 10 }}
          >
            {isEdit ? <Save size={18} /> : <ClipboardList size={18} />}
            {isEdit ? "Редактирование аудита" : "Создание аудита"}
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <form className="audit-upsert-form" onSubmit={handleSubmit}>
          <div className="modal-body audit-upsert-body" style={{overflowY:"auto", WebkitOverflowScrolling:"touch"}}>
            {error ? <div className="alert alert-error">{error}</div> : null}

            {loading ? (
              <div className="loading-center" style={{ padding: '40px 20px' }}>
                <div className="spinner" />
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Загрузка справочников…</span>
              </div>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label required">Название аудита</label>
                  <input
                    className="form-control"
                    value={form.title}
                    onChange={(e) => handleChange("title", e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Описание</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={form.description}
                    onChange={(e) => handleChange("description", e.target.value)}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label required">Шаблон</label>
                    <select
                      className="form-control"
                      value={form.template_id}
                      onChange={(e) => handleChange("template_id", e.target.value)}
                      disabled={templateLocked}
                      required
                    >
                      <option value="">Выберите шаблон...</option>
                      {templates.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label required">Аудитор</label>
                    <select
                      className="form-control"
                      value={form.auditor_id}
                      onChange={(e) => handleChange("auditor_id", e.target.value)}
                      disabled={auditorLocked}
                      required
                    >
                      <option value="">Выберите аудитора...</option>
                      {(auditors.length ? auditors : user ? [user] : []).map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.full_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Проверяемый</label>
                    <select
                      className="form-control"
                      value={form.customer_id}
                      onChange={(e) => handleChange("customer_id", e.target.value)}
                      disabled={customerLocked}
                    >
                      <option value="">Не выбран</option>
                      {customers.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.full_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Компания аудируемого</label>
                    <select
                      className="form-control"
                      value={form.audited_company_id}
                      onChange={(e) =>
                        handleChange("audited_company_id", e.target.value)
                      }
                    >
                      <option value="">Не выбрана</option>
                      {companies.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Компания заказчика</label>
                    <select
                      className="form-control"
                      value={form.customer_company_id}
                      onChange={(e) =>
                        handleChange("customer_company_id", e.target.value)
                      }
                    >
                      <option value="">Не выбрана</option>
                      {companies.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Внешний заказчик</label>
                    <input
                      className="form-control"
                      value={form.external_customer_name}
                      onChange={(e) =>
                        handleChange("external_customer_name", e.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Адрес площадки</label>
                    <input
                      className="form-control"
                      value={form.site_address}
                      onChange={(e) => handleChange("site_address", e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Вид аудита</label>
                    <input
                      className="form-control"
                      value={form.audit_type}
                      onChange={(e) => handleChange("audit_type", e.target.value)}
                      placeholder="Например, аудит поставщика"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Категория объекта</label>
                    <input
                      className="form-control"
                      value={form.category}
                      onChange={(e) => handleChange("category", e.target.value)}
                      placeholder="Ключевой поставщик / подрядчик"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Плановая дата</label>
                    <input
                      type="date"
                      className="form-control"
                      value={form.scheduled_date}
                      onChange={(e) =>
                        handleChange("scheduled_date", e.target.value)
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Режим контроля</label>
                    <select
                      className="form-control"
                      value={form.control_mode}
                      onChange={(e) => handleChange("control_mode", e.target.value)}
                    >
                      {CONTROL_MODES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Программа аудита</label>
                    <select
                      className="form-control"
                      value={form.program_id}
                      onChange={(e) => handleChange("program_id", e.target.value)}
                    >
                      <option value="">Не выбрана</option>
                      {programs.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.number || `Программа #${item.id}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Основание</label>
                    <input
                      className="form-control"
                      value={form.audit_basis}
                      onChange={(e) => handleChange("audit_basis", e.target.value)}
                      placeholder="План закупок / заявка / внешний заказ"
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Подпись / ФИО подписанта</label>
                    <input
                      className="form-control"
                      value={form.signature_name}
                      onChange={(e) =>
                        handleChange("signature_name", e.target.value)
                      }
                      placeholder="ФИО, должность"
                    />
                  </div>
                </div>

                {isEdit ? (
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Статус</label>
                      <select
                        className="form-control"
                        value={form.status}
                        onChange={(e) => handleChange("status", e.target.value)}
                      >
                        {STATUS_OPTIONS.map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label className="form-label">ID аудита</label>
                      <input
                        className="form-control"
                        value={audit?.id || "—"}
                        disabled
                      />
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="modal-footer audit-upsert-footer">
            <button
              type="button"
              className="btn btn-outline"
              onClick={onClose}
            >
              Отмена
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading || saving}
            >
              {saving
                ? "Сохранение..."
                : isEdit
                  ? "Сохранить изменения"
                  : "Создать аудит"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}