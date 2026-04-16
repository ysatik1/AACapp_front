import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ChevronLeft, ChevronRight, CalendarDays, X,
  UserCheck, Clock, CheckCircle, AlertCircle, RefreshCw,
} from 'lucide-react';
import { auditsApi, auditAssignmentsApi, getApiErrorMessage } from '../api';
import { useAuth } from '../store/AuthContext';
import AssignAuditorsModal from '../components/audits/AssignAuditorsModal';
import { Link } from 'react-router-dom';

/* ────── helpers ────── */
function getStatusMeta() {
  return {
    not_started: { label: 'Не начат',            color: '#344054', bg: '#f2f4f7' },
    in_progress:  { label: 'В работе',            color: '#175cd3', bg: '#eff8ff' },
    ready:        { label: 'Готов к завершению',  color: '#b54708', bg: '#fffaeb' },
    completed:    { label: 'Завершён',            color: '#027a48', bg: '#ecfdf3' },
  };
}

function statusMeta(s) { 
  const STATUS_META = getStatusMeta();
  return STATUS_META[s] || STATUS_META.not_started; 
}

function fmt(d, opts = {}) {
  if (!d) return '—';
  const dt = new Date(d);
  if (isNaN(dt)) return '—';
  return dt.toLocaleString('ru-RU', { day: '2-digit', month: 'short', ...opts });
}

function isSameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstWeekday(year, month) {
  const d = new Date(year, month, 1).getDay();
  return d === 0 ? 6 : d - 1; // Mon=0 … Sun=6
}

const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const DAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/* ────── Audit chip inside calendar cell ────── */
function AuditChip({ audit, onClick }) {
  const m = statusMeta(audit.status);
  return (
    <div
      onClick={e => { e.stopPropagation(); onClick(audit); }}
      title={audit.title}
      style={{
        background: m.bg, color: m.color,
        borderRadius: 6, padding: '2px 6px',
        fontSize: 10, fontWeight: 600,
        cursor: 'pointer', whiteSpace: 'nowrap',
        overflow: 'hidden', textOverflow: 'ellipsis',
        maxWidth: '100%',
        border: `1px solid ${m.color}22`,
        transition: 'opacity .12s',
      }}
    >
      {audit.title || `#${audit.id}`}
    </div>
  );
}

/* ────── Audit detail side panel ────── */
function AuditSidePanel({ audit, assignments, assignLoading, onAssign, onClose, isAdmin }) {
  const m = statusMeta(audit.status);
  const [showAssign, setShowAssign] = useState(false);

  const accepted  = assignments.filter(a => a.status === 'accepted');
  const pending   = assignments.filter(a => a.status === 'pending');
  const declined  = assignments.filter(a => a.status === 'declined');

  return (
    <>
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0,
        width: 380, background: '#fff',
        boxShadow: '-4px 0 30px rgba(0,0,0,0.12)',
        zIndex: 400, display: 'flex', flexDirection: 'column',
        animation: 'slideInRight .2s ease',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 20px 16px', borderBottom: `1px solid ${'#f0f0f0'}` }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 16, lineHeight: 1.3, marginBottom: 6 }}>
                {audit.title || `Аудит #${audit.id}`}
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: '3px 10px', background: m.bg, color: m.color }}>
                {m.label}
              </span>
            </div>
            <button className="btn btn-ghost btn-sm" style={{ flexShrink: 0 }} onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {audit.description && (
            <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 16, lineHeight: 1.5 }}>
              {audit.description}
            </p>
          )}

          <div style={{ display: 'grid', gap: 8, marginBottom: 20 }}>
            {[
              ['Плановая дата', fmt(audit.scheduled_date, { year: 'numeric', hour: '2-digit', minute: '2-digit' })],
              ['Аудитор', audit.auditor?.full_name || '—'],
              ['Проверяемый', audit.customer?.full_name || '—'],
              ['Шаблон', audit.template?.name || '—'],
            ].map(([label, value]) => (
              <div key={label} style={{ display: 'flex', gap: 8 }}>
                <span style={{ fontSize: 12, color: '#9ca3af', minWidth: 120 }}>{label}</span>
                <span style={{ fontSize: 13, fontWeight: 500 }}>{value}</span>
              </div>
            ))}
          </div>

          {/* Assignments */}
          <div style={{ borderTop: `1px solid ${'#f0f0f0'}`, paddingTop: 16 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 12, color: '#374151' }}>
              Назначенные аудиторы
            </div>

            {assignLoading ? (
              <div style={{ padding: 12, textAlign: 'center' }}><div className="spinner" /></div>
            ) : assignments.length === 0 ? (
              <div style={{ padding: '12px 0', color: '#9ca3af', fontSize: 13, textAlign: 'center' }}>
                Аудиторы ещё не назначены
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { group: accepted, icon: <CheckCircle size={12} />, color: '#16a34a', label: 'Подтвердили' },
                  { group: pending,  icon: <Clock size={12} />,        color: '#ca8a04', label: 'Ожидают ответа' },
                  { group: declined, icon: <AlertCircle size={12} />,  color: '#dc2626', label: 'Отказались' },
                ].map(({ group, icon, color, label }) =>
                  group.length > 0 && (
                    <div key={label}>
                      <div style={{ fontSize: 10, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                        {icon}{label}
                      </div>
                      {group.map(a => (
                        <div key={a.id} style={{ padding: '8px 10px', background: '#f9fafb', borderRadius: 8, marginBottom: 4 }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{a.auditor_name || `User #${a.auditor_user_id}`}</div>
                          {a.response_note && (
                            <div style={{ fontSize: 11, color: '#6b7280', marginTop: 3, fontStyle: 'italic' }}>
                              «{a.response_note}»
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '14px 20px', borderTop: `1px solid ${'#f0f0f0'}`, display: 'flex', gap: 8 }}>
          <Link to={`/audits/${audit.id}`} className="btn btn-outline btn-sm" style={{ flex: 1, justifyContent: 'center' }}>
            Открыть аудит
          </Link>
          {isAdmin && (
            <button
              className="btn btn-primary btn-sm"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              onClick={() => setShowAssign(true)}
            >
              <UserCheck size={14} /> Назначить аудиторов
            </button>
          )}
        </div>
      </div>

      {/* Overlay */}
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 399, background: 'rgba(0,0,0,0.15)' }}
        onClick={onClose}
      />

      {showAssign && (
        <AssignAuditorsModal
          audit={audit}
          onClose={() => setShowAssign(false)}
          onAssigned={() => { setShowAssign(false); onAssign(); }}
        />
      )}
    </>
  );
}

/* ────── Calendar cell ────── */
function CalendarCell({ date, audits, today, isCurrentMonth, onAuditClick }) {
  const isToday = isCurrentMonth && isSameDay(date, today);
  const dayAudits = audits.filter(a => {
    if (!a.scheduled_date) return false;
    return isSameDay(new Date(a.scheduled_date), date);
  });

  return (
    <div style={{
      minHeight: 90, padding: '6px 6px 4px',
      background: isToday ? ('#eff6ff') : isCurrentMonth ? ('#fff') : ('#fafafa'),
      border: `1px solid ${isToday ? ('#bfdbfe') : ('#f0f0f0')}`,
      borderRadius: 6, overflow: 'hidden',
    }}>
      <div style={{
        fontSize: 11, fontWeight: isToday ? 800 : 500,
        color: isToday ? ('#2563eb') : isCurrentMonth ? ('#374151') : ('#d1d5db'),
        marginBottom: 4,
      }}>
        {date.getDate()}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {dayAudits.slice(0, 3).map(a => (
          <AuditChip key={a.id} audit={a} onClick={onAuditClick} />
        ))}
        {dayAudits.length > 3 && (
          <div style={{ fontSize: 10, color: '#9ca3af', paddingLeft: 2 }}>
            +{dayAudits.length - 3} ещё
          </div>
        )}
      </div>
    </div>
  );
}

/* ────── Main page ────── */
export default function AuditCalendarPage() {
  const { user } = useAuth();
  const STATUS_META = useMemo(() => getStatusMeta(), []);
  const isAdmin = user?.role === 'admin';

  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());

  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [assignLoading, setAssignLoading] = useState(false);

  const loadAudits = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditsApi.list();
      setAudits(Array.isArray(res?.data) ? res.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAudits(); }, [loadAudits]);

  const loadAssignments = useCallback(async (auditId) => {
    setAssignLoading(true);
    try {
      const res = await auditAssignmentsApi.list(auditId);
      setAssignments(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setAssignments([]);
    } finally {
      setAssignLoading(false);
    }
  }, []);

  const handleSelectAudit = (audit) => {
    setSelected(audit);
    setAssignments([]);
    loadAssignments(audit.id);
  };

  const handleClosePanel = () => setSelected(null);

  /* Build calendar grid */
  const { cells } = useMemo(() => {
    const firstWeekday = getFirstWeekday(year, month);
    const daysInMonth = getDaysInMonth(year, month);
    const prevMonthDays = getDaysInMonth(year, month - 1);

    const cells = [];

    // Leading days from prev month
    for (let i = firstWeekday - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month - 1, prevMonthDays - i), isCurrentMonth: false });
    }
    // Current month
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), isCurrentMonth: true });
    }
    // Trailing days to fill 6 rows
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push({ date: new Date(year, month + 1, d), isCurrentMonth: false });
    }

    return { cells };
  }, [year, month]);

  const prevMonth = () => {
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  };

  /* Stats for current month */
  const monthAudits = useMemo(() =>
    audits.filter(a => {
      if (!a.scheduled_date) return false;
      const d = new Date(a.scheduled_date);
      return d.getFullYear() === year && d.getMonth() === month;
    }),
    [audits, year, month]
  );

  return (
    <div style={{ padding: 20 }}>
      {/* Page header */}
      <div className="page-header-row" style={{ marginBottom: 20 }}>
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h1>Календарь аудитов</h1>
          <p>Все аудиты по плановым датам. Нажмите на аудит, чтобы открыть детали и управлять командой.</p>
        </div>
        <button className="btn btn-outline" onClick={loadAudits}>
          <RefreshCw size={15} /> Обновить
        </button>
      </div>

      {error && (
        <div style={{ marginBottom: 16, padding: '10px 14px', borderRadius: 10, background: '#fef2f2', border: `1px solid ${'#fecaca'}`, color: '#dc2626', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* Month stats */}
      <div className="stats-grid" style={{ marginBottom: 16 }}>
        {[
          { label: `Аудитов в ${MONTHS_RU[month].toLowerCase()}`, value: monthAudits.length, color: undefined },
          { label: 'В работе',        value: monthAudits.filter(a => a.status === 'in_progress').length,  color: '#175cd3' },
          { label: 'Не начаты',       value: monthAudits.filter(a => a.status === 'not_started').length,  color: '#344054' },
          { label: 'Завершены',       value: monthAudits.filter(a => a.status === 'completed').length,    color: '#027a48' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-value" style={s.color ? { color: s.color } : {}}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Calendar container */}
      <div className="card">
        {/* Month nav */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: `1px solid ${'#f0f0f0'}` }}>
          <button className="btn btn-ghost btn-sm" onClick={prevMonth}><ChevronLeft size={18} /></button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CalendarDays size={18} color={'#2563eb'} />
            <span style={{ fontWeight: 700, fontSize: 17 }}>
              {MONTHS_RU[month]} {year}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={nextMonth}><ChevronRight size={18} /></button>
            <button className="btn btn-outline btn-sm" onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth()); }}>
              Сегодня
            </button>
          </div>
        </div>

        {/* Day headers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2, padding: '10px 16px 6px' }}>
          {DAYS_RU.map(d => (
            <div key={d} style={{ textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 }}>
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="loading-center" style={{ padding: 60 }}><div className="spinner" /></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2, padding: '0 16px 16px' }}>
            {cells.map((cell, i) => (
              <CalendarCell
                key={i}
                date={cell.date}
                isCurrentMonth={cell.isCurrentMonth}
                audits={audits}
                today={today}
                onAuditClick={handleSelectAudit}
              />
            ))}
          </div>
        )}

        {/* Legend */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid #f0f0f0', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {Object.entries(STATUS_META).map(([, m]) => (
            <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: 3, background: m.bg, border: `1px solid ${m.color}44` }} />
              <span style={{ fontSize: 11, color: '#6b7280' }}>{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Side panel */}
      {selected && (
        <AuditSidePanel
          audit={selected}
          assignments={assignments}
          assignLoading={assignLoading}
          isAdmin={isAdmin}
          onClose={handleClosePanel}
          onAssign={() => loadAssignments(selected.id)}
        />
      )}

      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(30px); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
      `}</style>
    </div>
  );
}
