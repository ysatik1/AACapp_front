import React, { useEffect, useMemo, useState } from 'react';
import { auditorPoolApi, usersApi, auditsApi, auditAssignmentsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import {
  Users, Tag, CheckCircle, Clock, Calendar, Star,
  Briefcase, UserCheck, UserPlus, Filter, Search, Plus, X,
} from 'lucide-react';

/* ─── Specialization catalogue ─────────────────────────── */
const SPECIALIZATIONS = [
  { value: 'supplier_audit',     label: 'Аудит поставщиков' },
  { value: 'process_audit',      label: 'Аудит процессов' },
  { value: 'quality_systems',    label: 'Системы менеджмента качества' },
  { value: 'food_safety',        label: 'Безопасность пищевой продукции' },
  { value: 'env_audit',          label: 'Экологический аудит' },
  { value: 'safety_audit',       label: 'Охрана труда и безопасность' },
  { value: 'financial_audit',    label: 'Финансовый аудит' },
  { value: 'it_audit',           label: 'ИТ-аудит' },
  { value: 'procurement',        label: 'Закупочная деятельность' },
  { value: 'construction',       label: 'Строительство и эксплуатация' },
  { value: 'franchise_audit',    label: 'Аудит франчайзи' },
  { value: 'compliance',         label: 'Комплаенс / нормативное соответствие' },
  { value: 'internal_control',   label: 'Внутренний контроль' },
  { value: 'risk_management',    label: 'Управление рисками' },
];

const AUDITOR_TYPES = [
  { value: 'staff',      label: 'Штатный аудитор',    color: '#1d4ed8', bg: '#dbeafe' },
  { value: 'contracted', label: 'Привлекаемый',        color: '#a16207', bg: '#fef9c3' },
];

const typeLabel = (t) => AUDITOR_TYPES.find(x=>x.value===t) || { label: t||'Штатный', color:'#1d4ed8', bg:'#dbeafe' };

function SpecTag({ value }) {
  const s = SPECIALIZATIONS.find(x=>x.value===value);
  return (
    <span style={{ display:'inline-flex', alignItems:'center', gap:4, background:'#f0f9ff', color:'#0369a1', border:'1px solid #bae6fd', borderRadius:999, padding:'2px 8px', fontSize:11, fontWeight:600 }}>
      <Tag size={10}/>{s?.label || value}
    </span>
  );
}

function AuditorCard({ profile, audits, onAssign, canManage, currentUserId, onApply }) {
  const [expanded, setExpanded] = useState(false);
  const typ = typeLabel(profile.auditor_type);
  const isMe = profile.user_id === currentUserId;
  const specsArr = Array.isArray(profile.specializations)
    ? profile.specializations
    : (profile.specializations||'').split(',').map(s=>s.trim()).filter(Boolean);

  return (
    <div className="card" style={{ marginBottom:10 }}>
      <div className="card-body">
        <div style={{ display:'flex', gap:14, alignItems:'flex-start', flexWrap:'wrap' }}>
          <div className="user-avatar" style={{ width:44, height:44, fontSize:15, flexShrink:0 }}>
            {profile.full_name?.split(' ').map(w=>w[0]).slice(0,2).join('')}
          </div>
          <div style={{ flex:1, minWidth:160 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
              <span style={{ fontWeight:700, fontSize:15 }}>{profile.full_name}</span>
              <span style={{ fontSize:11, background:typ.bg, color:typ.color, borderRadius:999, padding:'2px 8px', fontWeight:700 }}>{typ.label}</span>
              {isMe && <span className="badge badge-green">Это вы</span>}
            </div>
            {profile.job_title && <div style={{ fontSize:12, color:'#666', marginTop:2 }}><Briefcase size={11} style={{display:'inline',marginRight:3}}/>{profile.job_title}</div>}
            {profile.experience_years != null && (
              <div style={{ fontSize:12, color:'#666' }}><Star size={11} style={{display:'inline',marginRight:3}}/>{profile.experience_years} лет опыта</div>
            )}
          </div>
          <div style={{ display:'flex', gap:6, flexShrink:0, flexWrap:'wrap', alignItems:'center' }}>
            {profile.available_from && (
              <span style={{ fontSize:11, color:'#15803d', background:'#dcfce7', borderRadius:999, padding:'2px 8px', display:'flex', alignItems:'center', gap:4 }}>
                <CheckCircle size={10}/> Свободен с {String(profile.available_from).slice(0,10)}
              </span>
            )}
            {!profile.available_from && (
              <span style={{ fontSize:11, color:'#666', background:'#f5f5f5', borderRadius:999, padding:'2px 8px', display:'flex', alignItems:'center', gap:4 }}>
                <Clock size={10}/> Доступность не указана
              </span>
            )}
            <button className="btn btn-ghost btn-sm" onClick={()=>setExpanded(v=>!v)}>
              {expanded ? 'Свернуть' : 'Подробнее'}
            </button>
            {canManage && (
              <select className="form-control" style={{ fontSize:12, padding:'4px 8px', height:'auto', width:'auto', minWidth:180 }}
                defaultValue="" onChange={e=>{ if(e.target.value) { onAssign(profile.user_id, e.target.value); e.target.value=''; } }}>
                <option value="">Назначить на аудит…</option>
                {audits.filter(a=>a.status!=='completed').map(a=>(
                  <option key={a.id} value={a.id}>{a.title.slice(0,50)}</option>
                ))}
              </select>
            )}
            {profile.auditor_type==='contracted' && !isMe && !canManage && (
              <button className="btn btn-outline btn-sm" onClick={()=>onApply(profile.user_id)}><UserPlus size={13}/> Подать заявку</button>
            )}
          </div>
        </div>

        {expanded && (
          <div style={{ marginTop:14, paddingTop:14, borderTop:'1px solid #f0f0f0', display:'grid', gap:10 }}>
            {specsArr.length > 0 && (
              <div>
                <div style={{ fontSize:12, fontWeight:600, color:'#666', marginBottom:6 }}>Специализации</div>
                <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                  {specsArr.map(s=><SpecTag key={s} value={s}/>)}
                </div>
              </div>
            )}
            {profile.certifications && (
              <div>
                <div style={{ fontSize:12, fontWeight:600, color:'#666', marginBottom:4 }}>Сертификаты / квалификация</div>
                <div style={{ fontSize:13 }}>{profile.certifications}</div>
              </div>
            )}
            {profile.about && (
              <div>
                <div style={{ fontSize:12, fontWeight:600, color:'#666', marginBottom:4 }}>О себе</div>
                <div style={{ fontSize:13 }}>{profile.about}</div>
              </div>
            )}
            {profile.availability_note && (
              <div>
                <div style={{ fontSize:12, fontWeight:600, color:'#666', marginBottom:4 }}><Calendar size={11} style={{display:'inline',marginRight:3}}/>Комментарий по доступности</div>
                <div style={{ fontSize:13 }}>{profile.availability_note}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Profile edit modal ─────────────────────────────────── */
function ProfileModal({ profile, onClose, onSaved }) {
  const [form, setForm] = useState({
    auditor_type:     profile?.auditor_type     || 'staff',
    specializations:  Array.isArray(profile?.specializations) ? profile.specializations : (profile?.specializations||'').split(',').map(s=>s.trim()).filter(Boolean),
    experience_years: profile?.experience_years ?? '',
    certifications:   profile?.certifications   || '',
    about:            profile?.about            || '',
    available_from:   profile?.available_from   ? String(profile.available_from).slice(0,10) : '',
    availability_note:profile?.availability_note|| '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  const toggleSpec = (val) => {
    setForm(p => ({
      ...p,
      specializations: p.specializations.includes(val)
        ? p.specializations.filter(s=>s!==val)
        : [...p.specializations, val],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await auditorPoolApi.updateProfile(profile.user_id, {
        ...form,
        specializations: form.specializations,
        experience_years: form.experience_years !== '' ? Number(form.experience_years) : null,
      });
      onSaved();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal" style={{ maxWidth:700 }}>
        <div className="modal-header">
          <div className="modal-title"><UserCheck size={16} style={{display:'inline',marginRight:6}}/>Профиль аудитора</div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>
        <div className="modal-body">
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Тип аудитора</label>
              <select className="form-control" value={form.auditor_type} onChange={e=>setForm(p=>({...p,auditor_type:e.target.value}))}>
                {AUDITOR_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Лет опыта</label>
              <input type="number" className="form-control" value={form.experience_years} onChange={e=>setForm(p=>({...p,experience_years:e.target.value}))}/>
            </div>
            <div className="form-group">
              <label className="form-label">Свободен с</label>
              <input type="date" className="form-control" value={form.available_from} onChange={e=>setForm(p=>({...p,available_from:e.target.value}))}/>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Специализации</label>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginTop:6 }}>
              {SPECIALIZATIONS.map(s=>(
                <button key={s.value} type="button"
                  onClick={()=>toggleSpec(s.value)}
                  style={{
                    border:`1px solid ${form.specializations.includes(s.value)?'#0369a1':'#e5e7eb'}`,
                    background:form.specializations.includes(s.value)?'#dbeafe':'#fff',
                    color:form.specializations.includes(s.value)?'#0369a1':'#666',
                    borderRadius:999, padding:'4px 12px', fontSize:12, cursor:'pointer', fontWeight:600,
                  }}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Сертификаты / квалификация</label>
            <textarea className="form-control" rows={2} value={form.certifications} onChange={e=>setForm(p=>({...p,certifications:e.target.value}))} placeholder="Перечислите действующие сертификаты и квалификации…"/>
          </div>
          <div className="form-group">
            <label className="form-label">О себе</label>
            <textarea className="form-control" rows={3} value={form.about} onChange={e=>setForm(p=>({...p,about:e.target.value}))} placeholder="Краткое описание опыта и специфики работы…"/>
          </div>
          <div className="form-group">
            <label className="form-label">Комментарий по доступности</label>
            <input className="form-control" value={form.availability_note} onChange={e=>setForm(p=>({...p,availability_note:e.target.value}))} placeholder="Напр.: доступен в командировки 3-4 раза в месяц"/>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Отмена</button>
          <button className="btn btn-primary" disabled={saving} onClick={handleSave}>{saving?'Сохранение…':'Сохранить профиль'}</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Main page ─────────────────────────────────────────── */
export default function AuditorPoolPage() {
  const { user } = useAuth();
  const isAdmin   = user?.role === 'admin';
  const isAuditor = user?.role === 'auditor';

  const [profiles, setProfiles] = useState([]);
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [specFilter, setSpecFilter] = useState('');
  const [editingProfile, setEditingProfile] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [poolRes, auditsRes] = await Promise.all([
        auditorPoolApi.list(),
        (isAdmin||isAuditor) ? auditsApi.list().catch(()=>({data:[]})) : Promise.resolve({data:[]}),
      ]);
      setProfiles(Array.isArray(poolRes.data) ? poolRes.data : []);
      setAudits(Array.isArray(auditsRes.data) ? auditsRes.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter(p => {
      const specsArr = Array.isArray(p.specializations) ? p.specializations : (p.specializations||'').split(',').map(s=>s.trim()).filter(Boolean);
      const matchSearch = !q || (p.full_name||'').toLowerCase().includes(q) || (p.job_title||'').toLowerCase().includes(q) || specsArr.some(s=>s.toLowerCase().includes(q));
      const matchType = typeFilter==='all' || p.auditor_type===typeFilter;
      const matchSpec = !specFilter || specsArr.includes(specFilter);
      return matchSearch && matchType && matchSpec;
    });
  }, [profiles, search, typeFilter, specFilter]);

  const myProfile = profiles.find(p => p.user_id === user?.id);

  const handleAssign = async (auditorUserId, auditId) => {
    try {
      await auditAssignmentsApi.assign(auditId, { auditor_user_ids: [auditorUserId] });
      alert('Аудитор назначен на аудит.');
      load();
    } catch (e) { alert(getApiErrorMessage(e)); }
  };

  const handleApply = async (auditorUserId) => {
    const auditId = window.prompt('Введите ID аудита для подачи заявки:');
    if (!auditId) return;
    try {
      await auditorPoolApi.applyToAudit(Number(auditId), { auditor_user_id: auditorUserId });
      alert('Заявка подана.');
    } catch (e) { alert(getApiErrorMessage(e)); }
  };

  const handleEditMyProfile = () => {
    const p = myProfile || { user_id: user?.id, full_name: user?.full_name };
    setEditingProfile(p);
  };

  const summary = useMemo(() => ({
    total:      profiles.length,
    staff:      profiles.filter(p=>p.auditor_type==='staff').length,
    contracted: profiles.filter(p=>p.auditor_type==='contracted').length,
    available:  profiles.filter(p=>p.available_from).length,
  }), [profiles]);

  return (
    <div>
      <div className="page-header-row" style={{ marginBottom:20 }}>
        <div className="page-header" style={{ marginBottom:0 }}>
          <h1>Пул аудиторов</h1>
          <p>Биржа специализаций и доступности. Главный аудитор назначает команду, привлекаемые — видят открытые аудиты и могут заявиться сами.</p>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {(isAdmin||isAuditor) && (
            <button className="btn btn-outline" onClick={handleEditMyProfile}>
              <UserCheck size={15}/> Мой профиль аудитора
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom:16 }}>{error}</div>}

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom:16 }}>
        <div className="stat-card"><div className="stat-value">{summary.total}</div><div className="stat-label">Всего аудиторов</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color:'#1d4ed8' }}>{summary.staff}</div><div className="stat-label">Штатных</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color:'#a16207' }}>{summary.contracted}</div><div className="stat-label">Привлекаемых</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color:'#16a34a' }}>{summary.available}</div><div className="stat-label">Указали доступность</div></div>
      </div>

      {/* Filters */}
      <div className="card" style={{ marginBottom:16 }}>
        <div className="card-body" style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'center' }}>
          <div className="search-bar" style={{ flex:1, minWidth:220 }}>
            <Search size={15} className="search-bar-icon"/>
            <input placeholder="Поиск по имени, специализации, должности…" value={search} onChange={e=>setSearch(e.target.value)}/>
          </div>
          <div style={{ display:'flex', gap:8 }}>
            {['all','staff','contracted'].map(t=>(
              <button key={t} className={`tab-btn${typeFilter===t?' active':''}`} onClick={()=>setTypeFilter(t)}>
                {t==='all'?'Все':t==='staff'?'Штатные':'Привлекаемые'}
              </button>
            ))}
          </div>
          <select className="form-control" style={{ width:'auto', minWidth:200 }} value={specFilter} onChange={e=>setSpecFilter(e.target.value)}>
            <option value="">Все специализации</option>
            {SPECIALIZATIONS.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {(search||typeFilter!=='all'||specFilter) && (
            <button className="btn btn-ghost btn-sm" onClick={()=>{setSearch('');setTypeFilter('all');setSpecFilter('');}}>
              <X size={14}/> Сбросить
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="loading-center"><div className="spinner"/></div>
      ) : filtered.length===0 ? (
        <div className="empty-state">
          <Users size={36} color="#ddd"/>
          <h3>Аудиторов не найдено</h3>
          <p>Попробуйте изменить фильтры</p>
        </div>
      ) : (
        <div>
          {/* Group: staff first */}
          {['staff','contracted'].map(type=>{
            const group = filtered.filter(p=>p.auditor_type===type);
            if (!group.length) return null;
            const typeInfo = typeLabel(type);
            return (
              <div key={type} style={{ marginBottom:24 }}>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:12 }}>
                  <span style={{ fontSize:13, fontWeight:700, color:typeInfo.color }}>{typeInfo.label}</span>
                  <span style={{ fontSize:12, background:typeInfo.bg, color:typeInfo.color, borderRadius:999, padding:'2px 8px', fontWeight:600 }}>{group.length}</span>
                </div>
                {group.map(p=>(
                  <AuditorCard key={p.user_id} profile={p} audits={audits}
                    onAssign={handleAssign} canManage={isAdmin}
                    currentUserId={user?.id} onApply={handleApply}/>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Profile edit modal */}
      {editingProfile && (
        <ProfileModal profile={editingProfile} onClose={()=>setEditingProfile(null)} onSaved={()=>{setEditingProfile(null);load();}}/>
      )}
    </div>
  );
}
