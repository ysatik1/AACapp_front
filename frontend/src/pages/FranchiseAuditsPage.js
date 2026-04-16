import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  auditsApi,
  companiesApi,
  franchiseAuditsApi,
  getApiErrorMessage,
  templatesApi,
  usersApi,
} from '../api';

const defaultModules = [
  'Организационный блок',
  'Технологический процесс и качество работ',
  'Обучение и подтверждение компетенций',
  'Финансово-экономическая деятельность и расчеты',
  'Использование бренда и фирменного стиля',
  'Работа с библиотекой знаний',
  'Юридическое соответствие и конфиденциальность',
  'Охрана труда и промышленная безопасность',
];

const defaultRequestedDocs = [
  'Уставные документы Франчайзи',
  'Документы по персоналу и подтверждению компетенций',
  'Финансовая отчетность за проверяемый период',
  'Документы по текущим и завершенным проектам',
  'Внутренние организационные документы',
  'Документы по закупкам и сертификаты на материалы',
  'Юридические шаблоны и договоры',
  'Документы по оплате паушального взноса и роялти',
];

const kindOptions = [
  { value: 'initial', label: 'Первичный (вводный)' },
  { value: 'regular', label: 'Плановый регулярный' },
  { value: 'unplanned', label: 'Внеплановый' },
  { value: 'thematic', label: 'Тематическая проверка' },
];

const kindLabel = (value) => kindOptions.find((item) => item.value === value)?.label || value;

function buildDefaultTitle(kind, companyName, scheduledDate) {
  const kindName = kindLabel(kind);
  const suffix = scheduledDate ? new Date(scheduledDate).toLocaleDateString('ru-RU') : 'без даты';
  return `${kindName} · ${companyName || 'Франчайзи'} · ${suffix}`;
}

export default function FranchiseAuditsPage() {
  const [audits, setAudits] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [auditors, setAuditors] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [createMode, setCreateMode] = useState('new');
  const [form, setForm] = useState({
    audit_id: '',
    template_id: '',
    company_id: '',
    customer_id: '',
    lead_auditor_id: '',
    title: '',
    description: '',
    scheduled_date: '',
    audit_kind: 'regular',
    basis: '',
    contract_reference: '',
    site_address: '',
    notification_days: 14,
    notification_channel: 'email+messenger',
    modules: defaultModules.join('\n'),
    requested_documents: defaultRequestedDocs.join('\n'),
    locations: '',
    support_focus: true,
    brand_risk_focus: true,
    royalty_focus: true,
    knowledge_library_focus: true,
    competence_focus: true,
  });

  const load = async () => {
    try {
      const [a, c, t, u, customerUsers, i] = await Promise.all([
        auditsApi.list(),
        companiesApi.list(),
        templatesApi.list('published').catch(() => templatesApi.list()),
        usersApi.auditors(),
        usersApi.customers(),
        franchiseAuditsApi.list(),
      ]);
      setAudits(Array.isArray(a.data) ? a.data : []);
      setCompanies(Array.isArray(c.data) ? c.data : []);
      setTemplates(Array.isArray(t.data) ? t.data : []);
      setAuditors(Array.isArray(u.data) ? u.data : []);
      setCustomers(Array.isArray(customerUsers.data) ? customerUsers.data : []);
      setItems(Array.isArray(i.data) ? i.data : []);
      setError('');
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedCompany = useMemo(
    () => companies.find((company) => String(company.id) === String(form.company_id)),
    [companies, form.company_id]
  );

  const filteredCustomers = useMemo(() => {
    if (!selectedCompany) return [];
    const normalize = (value) => String(value || '').toLowerCase().replace(/[^0-9a-zа-я]+/gi, '');
    const companyTokens = new Set([
      normalize(selectedCompany.inn),
      normalize(selectedCompany.name),
      normalize(selectedCompany.legal_name),
    ].filter(Boolean));
    return customers.filter((customer) => {
      const profile = customer.company_profile || {};
      const customerTokens = [
        normalize(profile.company_inn),
        normalize(profile.company_name),
        normalize(profile.company_legal_name),
      ].filter(Boolean);
      if (!customerTokens.length) return false;
      return customerTokens.some((token) => Array.from(companyTokens).some((companyToken) => token === companyToken || token.includes(companyToken) || companyToken.includes(token)));
    });
  }, [customers, selectedCompany]);

  useEffect(() => {
    if (!form.company_id) {
      if (form.customer_id) {
        setForm((prev) => ({ ...prev, customer_id: '' }));
      }
      return;
    }
    if (form.customer_id && !filteredCustomers.some((customer) => String(customer.id) === String(form.customer_id))) {
      setForm((prev) => ({ ...prev, customer_id: '' }));
    }
  }, [filteredCustomers, form.company_id, form.customer_id]);

  useEffect(() => {
    if (createMode !== 'new') return;
    const generated = buildDefaultTitle(form.audit_kind, selectedCompany?.name, form.scheduled_date);
    setForm((prev) => ({ ...prev, title: prev.title?.trim() ? prev.title : generated }));
  }, [createMode, form.audit_kind, form.scheduled_date, selectedCompany?.name]);

  const resetForm = () => {
    setForm({
      audit_id: '',
      template_id: '',
      company_id: '',
      customer_id: '',
      lead_auditor_id: '',
      title: '',
      description: '',
      scheduled_date: '',
      audit_kind: 'regular',
      basis: '',
      contract_reference: '',
      site_address: '',
      notification_days: 14,
      notification_channel: 'email+messenger',
      modules: defaultModules.join('\n'),
      requested_documents: defaultRequestedDocs.join('\n'),
      locations: '',
      support_focus: true,
      brand_risk_focus: true,
      royalty_focus: true,
      knowledge_library_focus: true,
      competence_focus: true,
    });
    setCreateMode('new');
  };

  const contextPayload = {
    audit_id: Number(form.audit_id),
    company_id: form.company_id ? Number(form.company_id) : null,
    audit_kind: form.audit_kind,
    basis: form.basis || null,
    contract_reference: form.contract_reference || null,
    notification_days: Number(form.notification_days) || 14,
    notification_channel: form.notification_channel || 'email+messenger',
    modules: form.modules.split('\n').map((x) => x.trim()).filter(Boolean),
    requested_documents: form.requested_documents.split('\n').map((x) => x.trim()).filter(Boolean),
    locations: form.locations
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((address) => ({ address })),
    support_focus: form.support_focus,
    brand_risk_focus: form.brand_risk_focus,
    royalty_focus: form.royalty_focus,
    knowledge_library_focus: form.knowledge_library_focus,
    competence_focus: form.competence_focus,
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (form.customer_id && !filteredCustomers.some((customer) => String(customer.id) === String(form.customer_id))) {
        throw new Error('Выбранный сотрудник не относится к аудируемой организации');
      }
      if (createMode === 'new') {
        const createdAudit = await auditsApi.create({
          title: form.title?.trim() || `Аудит франчайзи: ${selectedCompany?.name || 'новый объект'}`,
          description: form.description?.trim() || '',
          template_id: Number(form.template_id),
          auditor_id: form.lead_auditor_id ? Number(form.lead_auditor_id) : null,
          customer_id: form.customer_id ? Number(form.customer_id) : null,
          scheduled_date: form.scheduled_date || null,
          audited_company_id: Number(form.company_id),
          site_address: form.site_address || null,
          audit_type: `franchise:${form.audit_kind}`,
          category: 'franchise',
          audit_basis: form.basis || null,
        });
        await franchiseAuditsApi.upsert({
          ...contextPayload,
          audit_id: Number(createdAudit?.data?.id),
        });
      } else {
        await franchiseAuditsApi.upsert(contextPayload);
      }
      resetForm();
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1>Аудиты франчайзи</h1>
        <p>Планирование, проведение и сопровождение аудитов франчайзи.</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <div className="card-title">Создать или привязать аудит франчайзи</div>
        </div>
        <div className="card-body">
          <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
            <button type="button" className={`btn ${createMode === 'new' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setCreateMode('new')}>
              Создать новый аудит франчайзи
            </button>
            <button type="button" className={`btn ${createMode === 'existing' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setCreateMode('existing')}>
              Привязать существующий аудит
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
            {createMode === 'existing' ? (
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Аудит</label>
                  <select className="form-control" value={form.audit_id} onChange={(e) => setForm({ ...form, audit_id: e.target.value })} required>
                    <option value="">Выберите аудит</option>
                    {audits.map((audit) => <option key={audit.id} value={audit.id}>{audit.title}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Компания-франчайзи</label>
                  <select className="form-control" value={form.company_id} onChange={(e) => setForm({ ...form, company_id: e.target.value })} required>
                    <option value="">Выберите компанию</option>
                    {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Тип аудита</label>
                  <select className="form-control" value={form.audit_kind} onChange={(e) => setForm({ ...form, audit_kind: e.target.value })}>
                    {kindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </div>
              </div>
            ) : (
              <>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Компания-франчайзи</label>
                    <select className="form-control" value={form.company_id} onChange={(e) => setForm({ ...form, company_id: e.target.value, title: '' })} required>
                      <option value="">Выберите компанию</option>
                      {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Шаблон аудита</label>
                    <select className="form-control" value={form.template_id} onChange={(e) => setForm({ ...form, template_id: e.target.value })} required>
                      <option value="">Выберите шаблон</option>
                      {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Тип аудита</label>
                    <select className="form-control" value={form.audit_kind} onChange={(e) => setForm({ ...form, audit_kind: e.target.value, title: '' })}>
                      {kindOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Плановая дата</label>
                    <input type="date" className="form-control" value={form.scheduled_date} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value, title: '' })} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Ведущий аудитор</label>
                    <select className="form-control" value={form.lead_auditor_id} onChange={(e) => setForm({ ...form, lead_auditor_id: e.target.value })}>
                      <option value="">Пока не назначать</option>
                      {auditors.map((auditor) => <option key={auditor.id} value={auditor.id}>{auditor.full_name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Сотрудник аудируемой стороны</label>
                    <select
                      className="form-control"
                      value={form.customer_id}
                      onChange={(e) => setForm({ ...form, customer_id: e.target.value })}
                      disabled={!form.company_id}
                    >
                      <option value="">{form.company_id ? 'Не выбирать сейчас' : 'Сначала выберите организацию'}</option>
                      {filteredCustomers.map((customer) => {
                        const profile = customer.company_profile || {};
                        const companyLabel = profile.company_name || profile.company_legal_name || '';
                        return (
                          <option key={customer.id} value={customer.id}>
                            {customer.full_name}{companyLabel ? ` · ${companyLabel}` : ''}
                          </option>
                        );
                      })}
                    </select>
                    <div style={{ color: '#6b7280', fontSize: 12, marginTop: 6 }}>
                      В списке показываются только пользователи-заказчики, чья компания совпадает с выбранной организацией по ИНН или названию.
                    </div>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Название аудита</label>
                    <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Название можно отредактировать вручную" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Адрес / площадка</label>
                    <input className="form-control" value={form.site_address} onChange={(e) => setForm({ ...form, site_address: e.target.value })} placeholder="Объект или офис франчайзи" />
                  </div>
                </div>
              </>
            )}

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Основание</label>
                <input className="form-control" value={form.basis} onChange={(e) => setForm({ ...form, basis: e.target.value })} placeholder="Годовой план, жалоба, первичный ввод и т.п." />
              </div>
              <div className="form-group">
                <label className="form-label">Договор / ссылка</label>
                <input className="form-control" value={form.contract_reference} onChange={(e) => setForm({ ...form, contract_reference: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Срок уведомления, дней</label>
                <input type="number" className="form-control" value={form.notification_days} onChange={(e) => setForm({ ...form, notification_days: e.target.value })} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Описание</label>
              <textarea className="form-control" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>

            <div className="form-group">
              <label className="form-label">Проверяемые области (по строке)</label>
              <textarea className="form-control" rows={5} value={form.modules} onChange={(e) => setForm({ ...form, modules: e.target.value })} />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Запрашиваемые документы (по строке)</label>
                <textarea className="form-control" rows={6} value={form.requested_documents} onChange={(e) => setForm({ ...form, requested_documents: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Объекты для выезда (по строке)</label>
                <textarea className="form-control" rows={6} value={form.locations} onChange={(e) => setForm({ ...form, locations: e.target.value })} placeholder="Адрес объекта 1&#10;Адрес объекта 2" />
              </div>
            </div>

            <div className="form-row">
              <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.support_focus} onChange={(e) => setForm({ ...form, support_focus: e.target.checked })} /> Поддержка и развитие</label>
              <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.brand_risk_focus} onChange={(e) => setForm({ ...form, brand_risk_focus: e.target.checked })} /> Защита бренда</label>
              <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.royalty_focus} onChange={(e) => setForm({ ...form, royalty_focus: e.target.checked })} /> Финансы и роялти</label>
              <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.knowledge_library_focus} onChange={(e) => setForm({ ...form, knowledge_library_focus: e.target.checked })} /> Библиотека знаний</label>
              <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.competence_focus} onChange={(e) => setForm({ ...form, competence_focus: e.target.checked })} /> Компетенции</label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ color: '#6b7280', fontSize: 13 }}>
                После создания аудит откроется как обычная карточка аудита. Назначение или смена аудиторов выполняется внутри аудита через административный блок.
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={resetForm}>Сбросить</button>
                <button className="btn btn-primary" disabled={saving}>
                  {saving ? 'Сохраняем…' : createMode === 'new' ? 'Создать франчайзинговый аудит' : 'Сохранить контекст процесса'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Реестр франчайзинговых аудитов</div>
        </div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr>
                <th>Аудит</th>
                <th>Франчайзи</th>
                <th>Тип</th>
                <th>Основание</th>
                <th>Уведомление</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {items.length ? items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.audit?.title || '—'}</div>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>ID аудита: {item.audit_id}</div>
                  </td>
                  <td>{item.company?.name || '—'}</td>
                  <td>{kindLabel(item.audit_kind)}</td>
                  <td>{item.basis || '—'}</td>
                  <td>{item.notification_days} дн. / {item.notification_channel}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <Link className="btn btn-secondary btn-sm" to={`/audits/${item.audit_id}`}>Открыть аудит</Link>
                      <Link className="btn btn-primary btn-sm" to={`/franchise/audits/${item.id}/flow`}>Master-flow</Link>
                      <Link className="btn btn-secondary btn-sm" to="/auditor-schedule">График аудиторов</Link>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={6}>Пока нет франчайзинговых аудитов.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
