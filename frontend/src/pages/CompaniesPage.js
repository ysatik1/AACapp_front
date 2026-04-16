import React, { useEffect, useState } from "react";
import { companiesApi, getApiErrorMessage } from "../api";
import { Plus, X, FileCheck, Building2, MapPin } from "lucide-react";

const emptyForm = { 
  name: "", 
  legal_name: "", 
  inn: "", 
  kpp: "", 
  email: "", 
  phone: "", 
  legal_address: "", 
  production_sites: [], 
  site_address: "", 
  director_name: "", 
  contact_person: "", 
  category_types: [], 
  business_activity_type: "", 
  compliance_requirements: {
    legal_status: null,
    financial_stability: null,
    reputation: null
  },
  notes: "" 
};

const CATEGORY_OPTIONS = [
  { value: 'supplier', label: 'Поставщик' },
  { value: 'contractor', label: 'Подрядчик' },
  { value: 'ecosystem_entity', label: 'Юр. лицо экосистемы' },
  { value: 'franchisee', label: 'Франчайзи' }
];

const COMPLIANCE_CRITERIA = [
  { 
    key: 'legal_status', 
    label: 'Юридическая состоятельность',
    items: [
      'Юридическое лицо зарегистрировано',
      'Статус действующее',
      'Нет процедур ликвидации/банкротства',
      'ОКВЭД соответствует деятельности',
      'Есть необходимые лицензии/СРО',
      'Нет в реестре недобросовестных поставщиков'
    ]
  },
  { 
    key: 'financial_stability', 
    label: 'Финансовая устойчивость',
    items: [
      'Бухотчетность представлена',
      'Нет отрицательных чистых активов',
      'Нет просрочки по налогам',
      'Выручка сопоставима с объемом'
    ]
  },
  { 
    key: 'reputation', 
    label: 'Репутация и опыт',
    items: [
      'Референс-лист представлен',
      'Нет судебных актов о нарушениях'
    ]
  }
];

export default function CompaniesPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [showCompliance, setShowCompliance] = useState(false);
  
  const load = async () => {
    try { 
      const res = await companiesApi.list(); 
      setItems(res.data || []); 
    }
    catch (e) { setError(getApiErrorMessage(e)); }
  };
  
  useEffect(() => { load(); }, []);
  
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      if (editingId) await companiesApi.update(editingId, form);
      else await companiesApi.create(form);
      setForm(emptyForm); 
      setEditingId(null); 
      setShowCompliance(false);
      load();
    } catch (e2) { setError(getApiErrorMessage(e2)); }
  };
  
  const edit = (item) => { 
    setEditingId(item.id); 
    setForm({ 
      ...emptyForm, 
      ...item,
      category_types: item.category_types || [],
      production_sites: item.production_sites || [],
      compliance_requirements: item.compliance_requirements || emptyForm.compliance_requirements
    }); 
    window.scrollTo({ top: 0, behavior: 'smooth' }); 
  };
  
  const toggleCategory = (value) => {
    const current = form.category_types || [];
    if (current.includes(value)) {
      setForm({ ...form, category_types: current.filter(c => c !== value) });
    } else {
      setForm({ ...form, category_types: [...current, value] });
    }
  };
  
  const addProductionSite = () => {
    setForm({ 
      ...form, 
      production_sites: [...(form.production_sites || []), { address: '', type: '', notes: '' }] 
    });
  };
  
  const removeProductionSite = (index) => {
    const sites = [...(form.production_sites || [])];
    sites.splice(index, 1);
    setForm({ ...form, production_sites: sites });
  };
  
  const updateProductionSite = (index, field, value) => {
    const sites = [...(form.production_sites || [])];
    sites[index] = { ...sites[index], [field]: value };
    setForm({ ...form, production_sites: sites });
  };
  
  const updateCompliance = (key, value) => {
    setForm({
      ...form,
      compliance_requirements: {
        ...(form.compliance_requirements || {}),
        [key]: value
      }
    });
  };
  
  return <div className="workspace-page">
    <div className="page-intro-card">
      <div className="page-intro-main">
        <h1>Компании и контрагенты</h1>
        <p>Реестр контрагентов с расширенной информацией для проведения аудитов</p>
      </div>
    </div>
    
    {error && <div className="alert alert-error">{error}</div>}
    
    <div className="workspace-grid-two">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            {editingId ? 'Редактирование контрагента' : 'Новый контрагент'}
          </div>
        </div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 20 }}>
            {/* Основная информация */}
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="workspace-section-label">Основная информация</div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label required">Название</label>
                  <input 
                    className="form-control" 
                    value={form.name} 
                    onChange={e=>setForm({ ...form, name: e.target.value })} 
                    required 
                  />
                </div>
                <div className="form-group">
                  <label className="form-label required">Email</label>
                  <input 
                    className="form-control" 
                    type="email"
                    value={form.email} 
                    onChange={e=>setForm({ ...form, email: e.target.value })} 
                    required 
                  />
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Юр. наименование</label>
                  <input 
                    className="form-control" 
                    value={form.legal_name} 
                    onChange={e=>setForm({ ...form, legal_name: e.target.value })} 
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Контактное лицо</label>
                  <input 
                    className="form-control" 
                    value={form.contact_person} 
                    onChange={e=>setForm({ ...form, contact_person: e.target.value })} 
                  />
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label required">ИНН</label>
                  <input 
                    className="form-control" 
                    value={form.inn} 
                    onChange={e=>setForm({ ...form, inn: e.target.value })} 
                    required 
                    placeholder="10 или 12 цифр" 
                    pattern="[0-9]{10,12}" 
                    title="ИНН должен содержать 10 или 12 цифр"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">КПП</label>
                  <input 
                    className="form-control" 
                    value={form.kpp} 
                    onChange={e=>setForm({ ...form, kpp: e.target.value })} 
                    placeholder="9 цифр"
                  />
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Телефон</label>
                  <input 
                    className="form-control" 
                    value={form.phone} 
                    onChange={e=>setForm({ ...form, phone: e.target.value })} 
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Руководитель</label>
                  <input 
                    className="form-control" 
                    value={form.director_name} 
                    onChange={e=>setForm({ ...form, director_name: e.target.value })} 
                  />
                </div>
              </div>
            </div>
            
            {/* Категории контрагента */}
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="workspace-section-label">
                <Building2 size={14} style={{ marginRight: 6 }} />
                Категории контрагента
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {CATEGORY_OPTIONS.map(cat => (
                  <button
                    key={cat.value}
                    type="button"
                    className={`btn ${(form.category_types || []).includes(cat.value) ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => toggleCategory(cat.value)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Вид деятельности */}
            <div className="form-group">
              <label className="form-label">Вид деятельности</label>
              <input 
                className="form-control" 
                value={form.business_activity_type} 
                onChange={e=>setForm({ ...form, business_activity_type: e.target.value })}
                placeholder="Например: производитель запорной арматуры, дистрибьютер насосов..."
              />
            </div>
            
            {/* Адреса */}
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="workspace-section-label">
                <MapPin size={14} style={{ marginRight: 6 }} />
                Адреса
              </div>
              <div className="form-group">
                <label className="form-label">Юридический/фактический адрес</label>
                <input 
                  className="form-control" 
                  value={form.legal_address} 
                  onChange={e=>setForm({ ...form, legal_address: e.target.value })} 
                />
              </div>
              
              <div className="form-group">
                <label className="form-label">Адрес проверяемой площадки</label>
                <input 
                  className="form-control" 
                  value={form.site_address} 
                  onChange={e=>setForm({ ...form, site_address: e.target.value })} 
                />
              </div>
              
              {/* Производственные площадки */}
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <label className="form-label" style={{ margin: 0 }}>Производственные площадки / склады</label>
                  <button 
                    type="button" 
                    className="btn btn-outline btn-sm"
                    onClick={addProductionSite}
                  >
                    <Plus size={14} /> Добавить
                  </button>
                </div>
                
                {(form.production_sites || []).map((site, index) => (
                  <div key={index} style={{ 
                    display: 'grid', 
                    gap: 8, 
                    padding: 12, 
                    border: '1px solid var(--border)', 
                    borderRadius: 8,
                    background: 'var(--bg-secondary)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: 12 }}>Площадка #{index + 1}</strong>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeProductionSite(index)}
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <input
                      className="form-control"
                      placeholder="Адрес"
                      value={site.address || ''}
                      onChange={e => updateProductionSite(index, 'address', e.target.value)}
                    />
                    <div className="form-row">
                      <input
                        className="form-control"
                        placeholder="Тип (цех, склад, офис...)"
                        value={site.type || ''}
                        onChange={e => updateProductionSite(index, 'type', e.target.value)}
                      />
                      <input
                        className="form-control"
                        placeholder="Примечание"
                        value={site.notes || ''}
                        onChange={e => updateProductionSite(index, 'notes', e.target.value)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Базовые требования к благонадежности */}
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div className="workspace-section-label">
                  <FileCheck size={14} style={{ marginRight: 6 }} />
                  Базовые требования к благонадежности
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowCompliance(!showCompliance)}
                >
                  {showCompliance ? 'Скрыть' : 'Показать'}
                </button>
              </div>
              
              {showCompliance && (
                <div style={{ display: 'grid', gap: 16, padding: 16, background: 'var(--bg-secondary)', borderRadius: 12 }}>
                  {COMPLIANCE_CRITERIA.map(section => (
                    <div key={section.key} style={{ display: 'grid', gap: 8 }}>
                      <strong style={{ fontSize: 13 }}>{section.label}</strong>
                      <div style={{ display: 'grid', gap: 6 }}>
                        {section.items.map((item, idx) => (
                          <label key={idx} style={{ 
                            display: 'flex', 
                            alignItems: 'flex-start', 
                            gap: 8, 
                            fontSize: 13,
                            cursor: 'pointer'
                          }}>
                            <input 
                              type="checkbox"
                              style={{ marginTop: 2 }}
                              checked={form.compliance_requirements?.[section.key]?.[idx] || false}
                              onChange={e => {
                                const current = form.compliance_requirements?.[section.key] || {};
                                updateCompliance(section.key, { ...current, [idx]: e.target.checked });
                              }}
                            />
                            <span>{item}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            {/* Примечания */}
            <div className="form-group">
              <label className="form-label">Дополнительные примечания</label>
              <textarea 
                className="form-control" 
                rows={3} 
                value={form.notes} 
                onChange={e=>setForm({ ...form, notes: e.target.value })} 
              />
            </div>
            
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              {editingId && (
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => { 
                    setEditingId(null); 
                    setForm(emptyForm); 
                    setShowCompliance(false);
                  }}
                >
                  Отменить
                </button>
              )}
              <button className="btn btn-primary" type="submit">
                {editingId ? 'Сохранить изменения' : 'Создать контрагента'}
              </button>
            </div>
          </form>
        </div>
      </div>
      
      <div className="card">
        <div className="card-header">
          <div className="card-title">Реестр контрагентов ({items.length})</div>
        </div>
        <div className="card-body">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Компания</th>
                  <th>ИНН</th>
                  <th>Категории</th>
                  <th>Email</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.name}</strong>
                      {item.legal_name && (
                        <div style={{ fontSize: 11, color: '#666', marginTop: 2 }}>
                          {item.legal_name}
                        </div>
                      )}
                      {item.business_activity_type && (
                        <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                          {item.business_activity_type}
                        </div>
                      )}
                    </td>
                    <td>
                      <code>{item.inn || '—'}</code>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {(item.category_types || []).map(cat => {
                          const catOption = CATEGORY_OPTIONS.find(o => o.value === cat);
                          return catOption ? (
                            <span key={cat} className="ui-badge ui-badge-neutral" style={{ fontSize: 10 }}>
                              {catOption.label}
                            </span>
                          ) : null;
                        })}
                        {(!item.category_types || item.category_types.length === 0) && '—'}
                      </div>
                    </td>
                    <td>{item.email}</td>
                    <td>
                      <button 
                        className="btn btn-outline btn-sm" 
                        onClick={() => edit(item)}
                      >
                        Изменить
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
