import React, { useEffect, useState, useMemo } from 'react';
import {
  X, Search, Tag, Star, Briefcase, CheckCircle, Clock,
  UserCheck, Users, ChevronRight, AlertCircle,
} from 'lucide-react';
import { auditorPoolApi, auditAssignmentsApi, getApiErrorMessage } from '../../api';
import ModalPortal from '../common/ModalPortal';

const SPECIALIZATIONS = [
  { value: 'supplier_audit',   label: 'Аудит поставщиков' },
  { value: 'process_audit',    label: 'Аудит процессов' },
  { value: 'quality_systems',  label: 'Системы менеджмента качества' },
  { value: 'food_safety',      label: 'Безопасность пищевой продукции' },
  { value: 'env_audit',        label: 'Экологический аудит' },
  { value: 'safety_audit',     label: 'Охрана труда и безопасность' },
  { value: 'financial_audit',  label: 'Финансовый аудит' },
  { value: 'it_audit',         label: 'ИТ-аудит' },
  { value: 'procurement',      label: 'Закупочная деятельность' },
  { value: 'construction',     label: 'Строительство и эксплуатация' },
  { value: 'franchise_audit',  label: 'Аудит франчайзи' },
  { value: 'compliance',       label: 'Комплаенс / нормативное соответствие' },
  { value: 'internal_control', label: 'Внутренний контроль' },
  { value: 'risk_management',  label: 'Управление рисками' },
];

function specLabel(val) {
  return SPECIALIZATIONS.find(s => s.value === val)?.label || val;
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).slice(0, 2).join('');
}

function AuditorMiniCard({ profile, selected, onToggle, assignment }) {
  const specs = Array.isArray(profile.specializations)
    ? profile.specializations
    : (profile.specializations || '').split(',').map(s => s.trim()).filter(Boolean);

  const isStaff = profile.auditor_type !== 'contracted';

  return (
    <div
      onClick={() => onToggle(profile.user_id)}
      style={{
        border: `2px solid ${selected ? '#2563eb' : '#e5e7eb'}`,
        borderRadius: 14,
        padding: '14px 16px',
        cursor: 'pointer',
        background: selected ? '#eff6ff' : '#fff',
        transition: 'all 0.15s',
        position: 'relative',
        userSelect: 'none',
      }}
    >
      {selected && (
        <div style={{
          position: 'absolute', top: 10, right: 10,
          width: 22, height: 22, borderRadius: '50%',
          background: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <CheckCircle size={14} color="#fff" />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{
          width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
          background: isStaff ? 'linear-gradient(135deg,#1d4ed8,#3b82f6)' : 'linear-gradient(135deg,#a16207,#ca8a04)',
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: 14,
        }}>
          {getInitials(profile.full_name)}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {profile.full_name}
          </div>
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 1 }}>
            {profile.job_title || (isStaff ? 'Штатный аудитор' : 'Привлекаемый')}
          </div>
        </div>
      </div>

      {profile.experience_years != null && (
        <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
          <Star size={10} /> {profile.experience_years} лет опыта
        </div>
      )}

      {specs.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {specs.slice(0, 3).map(s => (
            <span key={s} style={{
              fontSize: 10, fontWeight: 600, borderRadius: 999,
              padding: '2px 7px', background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd',
              display: 'flex', alignItems: 'center', gap: 3,
            }}>
              <Tag size={8} />{specLabel(s)}
            </span>
          ))}
          {specs.length > 3 && (
            <span style={{ fontSize: 10, color: '#9ca3af', padding: '2px 4px' }}>+{specs.length - 3}</span>
          )}
        </div>
      )}

      {assignment && (
        <div style={{ marginTop: 8, fontSize: 10, color: assignment.status === 'accepted' ? '#15803d' : assignment.status === 'pending' ? '#b45309' : '#b91c1c', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Clock size={9} /> {assignment.status === 'accepted' ? 'Уже подтвержден' : assignment.status === 'pending' ? 'Ожидает ответа' : 'Ранее отказался'}
        </div>
      )}

      {profile.available_from && (
        <div style={{ marginTop: 8, fontSize: 10, color: '#16a34a', display: 'flex', alignItems: 'center', gap: 4 }}>
          <CheckCircle size={9} /> Свободен с {String(profile.available_from).slice(0, 10)}
        </div>
      )}
    </div>
  );
}

export default function AssignAuditorsModal({ audit, onClose, onAssigned }) {
  const [profiles, setProfiles] = useState([]);
  const [existing, setExisting] = useState([]);
  const [existingMap, setExistingMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(new Set());
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => document.body.classList.remove('modal-open');
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      auditorPoolApi.list(),
      auditAssignmentsApi.list(audit.id).catch(() => ({ data: [] })),
    ]).then(([poolRes, assignRes]) => {
      setProfiles(Array.isArray(poolRes.data) ? poolRes.data : []);
      const assignments = Array.isArray(assignRes.data) ? assignRes.data : [];
      const existingIds = new Set(assignments.filter(a => a.status !== 'revoked').map(a => a.auditor_user_id));
      setExisting(existingIds);
      setExistingMap(Object.fromEntries(assignments.map(a => [a.auditor_user_id, a])));
      setSelected(new Set(existingIds));
    }).catch(e => setError(getApiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [audit.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter(p => {
      if (!q) return true;
      const specs = Array.isArray(p.specializations) ? p.specializations : (p.specializations || '').split(',').map(s => s.trim()).filter(Boolean);
      return (
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.job_title || '').toLowerCase().includes(q) ||
        specs.some(s => specLabel(s).toLowerCase().includes(q))
      );
    });
  }, [profiles, search]);

  const toggle = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleAssign = async () => {
    setSaving(true);
    setError('');
    try {
      await auditAssignmentsApi.assign(audit.id, {
        auditor_user_ids: Array.from(selected),
        note: note.trim() || null,
      });
      onAssigned?.();
      onClose();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const newlySelected = [...selected].filter(id => !existing.has(id));

  return (
    <ModalPortal>
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 920, maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <UserCheck size={18} />
            Назначить аудиторов
            <span style={{ fontSize: 13, fontWeight: 400, color: '#6b7280', marginLeft: 4 }}>
              — {audit.title || `Аудит #${audit.id}`}
            </span>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ padding: '12px 20px', borderBottom: '1px solid #f0f0f0' }}>
          <div className="search-bar" style={{ maxWidth: 340 }}>
            <Search size={14} className="search-bar-icon" />
            <input
              placeholder="Поиск по имени или специализации…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {error && (
            <div style={{ marginBottom: 14, padding: '10px 14px', borderRadius: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={14} />{error}
            </div>
          )}

          {loading ? (
            <div className="loading-center"><div className="spinner" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <Users size={32} color="#ddd" />
              <p>Аудиторы не найдены</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {filtered.map(p => (
                <AuditorMiniCard
                  key={p.user_id}
                  profile={p}
                  selected={selected.has(p.user_id)}
                  onToggle={toggle}
                  assignment={existingMap[p.user_id]}
                />
              ))}
            </div>
          )}
        </div>

        <div style={{ padding: '14px 20px', borderTop: '1px solid #f0f0f0', background: '#fafafa' }}>
          <div style={{ marginBottom: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 600, color: '#374151', display: 'block', marginBottom: 5 }}>
              Примечание для аудиторов (необязательно)
            </label>
            <textarea
              className="form-control"
              rows={2}
              placeholder="Например: аудит на объекте в Санкт-Петербурге, требуется выезд на 3 дня…"
              value={note}
              onChange={e => setNote(e.target.value)}
              style={{ fontSize: 13 }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ fontSize: 13, color: '#6b7280' }}>
              Выбрано: <strong style={{ color: '#1f2937' }}>{selected.size}</strong> аудитор(ов)
              {newlySelected.length > 0 && (
                <span style={{ marginLeft: 8, color: '#2563eb' }}>
                  (+{newlySelected.length} новых приглашений)
                </span>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-outline" onClick={onClose}>Отмена</button>
              <button className="btn btn-outline" onClick={() => setSelected(new Set())}>Снять всех</button>
              <button
                className="btn btn-primary"
                onClick={handleAssign}
                disabled={saving}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {saving ? 'Сохранение…' : (
                  <><ChevronRight size={15} /> Назначить и отправить уведомления</>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}
