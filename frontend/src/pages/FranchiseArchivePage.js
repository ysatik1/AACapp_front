import React, { useEffect, useMemo, useState } from 'react';
import { ArchiveRestore, Archive as ArchiveIcon, Clock3, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import { auditArchiveApi, getApiErrorMessage } from '../api';

const STATUS_LABELS = {
  active: 'Активный контур',
  eligible: 'Готов к архиву',
  archived: 'В архиве',
  hold: 'Legal hold',
  disposal_due: 'Срок хранения истёк',
};

function fmt(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ru-RU');
}

function statusVariant(status) {
  if (status === 'archived') return 'success';
  if (status === 'eligible') return 'warning';
  if (status === 'hold' || status === 'disposal_due') return 'danger';
  return 'neutral';
}

function blockMessage(blocker) {
  if (!blocker) return '—';
  if (typeof blocker === 'string') return blocker;
  return blocker.message || blocker.detail || JSON.stringify(blocker);
}

export default function FranchiseArchivePage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState('');
  const [includeActive, setIncludeActive] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await auditArchiveApi.list({ include_active: includeActive, profile: 'franchise' });
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [includeActive]);

  const stats = useMemo(() => ({
    total: rows.length,
    eligible: rows.filter((row) => row.archive_status === 'eligible').length,
    archived: rows.filter((row) => row.archive_status === 'archived').length,
    hold: rows.filter((row) => row.archive_status === 'hold').length,
    disposal: rows.filter((row) => row.archive_status === 'disposal_due').length,
  }), [rows]);

  const runAction = async (key, action) => {
    setBusyKey(key);
    setError('');
    try {
      await action();
      await load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div>
      <div className="page-header hero-header">
        <div>
          <div className="page-eyebrow"><Sparkles size={14} /> Archive & retention</div>
          <h1>Архив франчайзинговых аудитов</h1>
          <p>
            Здесь видно, какие аудиты уже можно выводить из активного контура, какие ещё удерживаются
            блокерами, и по каким кейсам действует legal hold или уже подошёл срок хранения.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline" onClick={() => runAction('sync', () => auditArchiveApi.syncAll())}>
            {busyKey === 'sync' ? 'Синхронизируем…' : 'Синхронизировать'}
          </button>
          <button type="button" className="btn btn-outline" onClick={load}>
            Обновить
          </button>
        </div>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="wow-stats-grid" style={{ marginBottom: 18 }}>
        <div className="wow-stat-card">
          <div className="wow-stat-icon calm"><Clock3 size={18} /></div>
          <div className="wow-stat-value">{stats.total}</div>
          <div className="wow-stat-label">Карточек в контуре</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon warm"><ArchiveIcon size={18} /></div>
          <div className="wow-stat-value">{stats.eligible}</div>
          <div className="wow-stat-label">Готовы к архиву</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon ok"><ShieldCheck size={18} /></div>
          <div className="wow-stat-value">{stats.archived}</div>
          <div className="wow-stat-label">Уже в архиве</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon danger"><ShieldAlert size={18} /></div>
          <div className="wow-stat-value">{stats.hold + stats.disposal}</div>
          <div className="wow-stat-label">Hold / disposal due</div>
        </div>
      </div>

      <div className="card premium-note" style={{ marginBottom: 18 }}>
        <div className="card-body" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <strong>Безопасное поведение:</strong> архивирование доступно только после полного закрытия,
            верификации, отработки доставок и возражений. Нельзя случайно «спрятать» незавершённый аудит.
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <input type="checkbox" checked={includeActive} onChange={(e) => setIncludeActive(e.target.checked)} />
            Показывать активные записи
          </label>
        </div>
      </div>

      <div className="card card-premium-table">
        <div className="card-header">
          <div className="card-title">Реестр архивации</div>
        </div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr>
                <th>Аудит</th>
                <th>Профиль</th>
                <th>Статус</th>
                <th>Основание хранения</th>
                <th>Срок</th>
                <th>Блокеры</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.length ? rows.map((row) => {
                const blockers = Array.isArray(row.blockers) ? row.blockers : [];
                return (
                  <tr key={row.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{row.audit_title || `Аудит #${row.audit_id}`}</div>
                      <div className="muted-inline">ID: {row.audit_id}</div>
                    </td>
                    <td>{row.regulation_profile || 'franchise'}</td>
                    <td>
                      <span className={`status-badge status-${row.archive_status || 'active'}`}>
                        {STATUS_LABELS[row.archive_status] || row.archive_status}
                      </span>
                    </td>
                    <td style={{ maxWidth: 280 }}>
                      <div>{row.retention_basis || '—'}</div>
                      <div className="muted-inline">Старт: {fmt(row.retention_started_at)} · До: {fmt(row.retention_until)}</div>
                    </td>
                    <td>
                      <div>Готов к архиву: {fmt(row.archive_eligible_at)}</div>
                      <div className="muted-inline">Архивирован: {fmt(row.archived_at)}</div>
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      {blockers.length ? (
                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                          {blockers.slice(0, 3).map((blocker, idx) => <li key={`${row.id}-blocker-${idx}`}>{blockMessage(blocker)}</li>)}
                        </ul>
                      ) : row.legal_hold ? (
                        <div>{row.legal_hold_reason || 'Включён legal hold'}</div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={busyKey === `archive-${row.audit_id}` || row.archive_status === 'archived'}
                          onClick={() => runAction(`archive-${row.audit_id}`, () => auditArchiveApi.archive(row.audit_id, { reason: 'ui_archive_center' }))}
                        >
                          {busyKey === `archive-${row.audit_id}` ? 'Архивируем…' : 'В архив'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={busyKey === `unarchive-${row.audit_id}` || row.archive_status !== 'archived'}
                          onClick={() => runAction(`unarchive-${row.audit_id}`, () => auditArchiveApi.unarchive(row.audit_id, { note: 'ui_archive_center' }))}
                        >
                          {busyKey === `unarchive-${row.audit_id}` ? 'Возвращаем…' : 'Вернуть'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={busyKey === `hold-${row.audit_id}`}
                          onClick={() => runAction(`hold-${row.audit_id}`, () => auditArchiveApi.legalHold(row.audit_id, { enabled: !row.legal_hold, reason: row.legal_hold ? null : 'ui_legal_hold_toggle' }))}
                        >
                          {row.legal_hold ? 'Снять hold' : 'Legal hold'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={7}>{loading ? 'Загружаем архивный контур…' : 'Записей пока нет.'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
