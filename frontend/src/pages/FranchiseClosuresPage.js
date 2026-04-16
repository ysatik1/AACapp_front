import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, ShieldCheck, Sparkles } from 'lucide-react';
import {
  franchiseClosuresApi,
  franchiseClosureRegistryApi,
  franchiseEscalationsApi,
  franchisePrescriptionsApi,
  getApiErrorMessage,
} from '../api';

const STATUS_LABELS = {
  open: 'Открыт до полного закрытия',
  closed: 'Закрыт по регламенту',
  closed_with_followup: 'Закрыт, контроль продолжается',
};

function saveBlob(r, f) {
  const b = new Blob([r.data], { type: r.headers['content-type'] || 'application/pdf' });
  const u = window.URL.createObjectURL(b);
  const a = document.createElement('a');
  a.href = u;
  a.download = f;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(u);
}

function toDate(value) {
  return value ? String(value).slice(0, 10) : '—';
}

export default function FranchiseClosuresPage() {
  const [items, setItems] = useState([]);
  const [registries, setRegistries] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [escalations, setEscalations] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [c, r, p, e] = await Promise.all([
        franchiseClosuresApi.list(),
        franchiseClosureRegistryApi.list(),
        franchisePrescriptionsApi.list(),
        franchiseEscalationsApi.list(),
      ]);
      setItems(Array.isArray(c.data) ? c.data : []);
      setRegistries(Array.isArray(r.data) ? r.data : []);
      setPrescriptions(Array.isArray(p.data) ? p.data : []);
      setEscalations(Array.isArray(e.data) ? e.data : []);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const stats = useMemo(() => {
    const closed = items.filter((item) => item.closure_status === 'closed').length;
    const followup = items.filter((item) => item.closure_status === 'closed_with_followup').length;
    const open = items.filter((item) => item.closure_status === 'open').length;
    const strictOpen = prescriptions.reduce(
      (sum, row) => sum + Number(row.summary?.strict_items || 0) - Number(row.summary?.verified_items || 0),
      0
    );
    const openEscalations = escalations.filter((item) => ['open', 'in_progress'].includes(item.status)).length;
    return { closed, followup, open, strictOpen, openEscalations };
  }, [items, prescriptions, escalations]);

  const registryMap = useMemo(
    () => new Map(registries.map((row) => [String(row.audit_id), row])),
    [registries]
  );
  const prescriptionMap = useMemo(
    () => new Map(prescriptions.map((row) => [String(row.audit?.id || ''), row])),
    [prescriptions]
  );

  return (
    <div>
      <div className="page-header hero-header">
        <div>
          <div className="page-eyebrow"><Sparkles size={14} /> Автоматизированное закрытие</div>
          <h1>Статус закрытия франчайзинговых аудитов</h1>
          <p>
            Карточка больше не живёт отдельно от реальности. Статус закрытия теперь строится
            автоматически из верификации пунктов КН/ЗН, реестра закрытия и активных эскалаций.
          </p>
        </div>
        <button type="button" className="btn btn-outline" onClick={load}>
          Обновить контур
        </button>
      </div>

      {error ? <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div> : null}

      <div className="wow-stats-grid" style={{ marginBottom: 18 }}>
        <div className="wow-stat-card">
          <div className="wow-stat-icon ok"><CheckCircle2 size={18} /></div>
          <div className="wow-stat-value">{stats.closed}</div>
          <div className="wow-stat-label">Закрыто по регламенту</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon warm"><ShieldCheck size={18} /></div>
          <div className="wow-stat-value">{stats.followup}</div>
          <div className="wow-stat-label">Закрыто с follow-up</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon danger"><AlertTriangle size={18} /></div>
          <div className="wow-stat-value">{stats.strictOpen}</div>
          <div className="wow-stat-label">Незакрытых пунктов КН/ЗН</div>
        </div>
        <div className="wow-stat-card">
          <div className="wow-stat-icon calm"><ClipboardCheck size={18} /></div>
          <div className="wow-stat-value">{stats.openEscalations}</div>
          <div className="wow-stat-label">Активных эскалаций</div>
        </div>
      </div>

      <div className="card premium-note" style={{ marginBottom: 18 }}>
        <div className="card-body">
          <strong>Что изменилось:</strong> ручное формальное закрытие больше не может “обогнать”
          фактическое устранение нарушений. Если хотя бы один пункт КН/ЗН не верифицирован,
          аудит останется открытым. Это безопаснее для демонстрации заказчику и ближе к документам.
        </div>
      </div>

      <div className="card card-premium-table">
        <div className="card-header">
          <div className="card-title">Контур закрытия по аудитам</div>
        </div>
        <div className="card-body table-wrap">
          <table>
            <thead>
              <tr>
                <th>Аудит</th>
                <th>Статус</th>
                <th>Реестр</th>
                <th>Верификация</th>
                <th>Дата закрытия</th>
                <th>Основание</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {!loading && items.length ? items.map((item) => {
                const registry = registryMap.get(String(item.audit_id));
                const prescription = prescriptionMap.get(String(item.audit_id));
                const verified = Number(prescription?.summary?.verified_items || 0);
                const strict = Number(prescription?.summary?.strict_items || 0);
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: 700 }}>{item.audit?.title || '—'}</div>
                      <div className="muted-inline">{prescription?.number || 'Предписание не заполнено'}</div>
                    </td>
                    <td>
                      <span className={`status-badge status-${item.closure_status || 'open'}`}>
                        {STATUS_LABELS[item.closure_status] || item.closure_status}
                      </span>
                    </td>
                    <td>{registry ? `${registry.closed_items} / ${registry.total_items}` : '—'}</td>
                    <td>{strict ? `${verified} из ${strict}` : '—'}</td>
                    <td>{toDate(item.closed_at)}</td>
                    <td style={{ maxWidth: 320 }}>{item.basis_document || 'Автоматически по регламенту'}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={async () => {
                          try {
                            const r = await franchiseClosuresApi.pdf(item.id);
                            saveBlob(r, `franchise_closure_${item.id}.pdf`);
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          }
                        }}
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              }) : (
                <tr>
                  <td colSpan={7}>{loading ? 'Загружаем контур закрытия…' : 'Пока нет записей.'}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
