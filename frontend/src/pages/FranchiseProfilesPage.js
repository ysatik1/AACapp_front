import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { companiesApi, franchiseProfilesApi, getApiErrorMessage } from '../api';

function fmtDate(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString('ru-RU');
  } catch {
    return value;
  }
}

const escalationLabels = {
  none: 'Нет',
  first_warning: '1-е предупреждение',
  second_warning: '2-е предупреждение',
  rights_limited: 'Ограничение прав',
  suspension: 'Приостановление',
  termination: 'Расторжение',
};

export default function FranchiseProfilesPage() {
  const [companies, setCompanies] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [form, setForm] = useState({
    company_id: '', franchise_code: '', contract_number: '', contract_start: '', contract_end: '',
    curator_name: '', curator_email: '', royalty_terms: '', audit_frequency_months: 12,
    onboarding_date: '', brandbook_version: '', knowledge_library_url: '', is_new_partner: false,
  });

  const load = async () => {
    try {
      const [cRes, pRes] = await Promise.all([companiesApi.list(), franchiseProfilesApi.list()]);
      setCompanies(Array.isArray(cRes.data) ? cRes.data : []);
      setProfiles(Array.isArray(pRes.data) ? pRes.data : []);
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    try {
      await franchiseProfilesApi.upsert({
        ...form,
        company_id: Number(form.company_id),
        audit_frequency_months: Number(form.audit_frequency_months) || null,
      });
      setForm({
        company_id: '', franchise_code: '', contract_number: '', contract_start: '', contract_end: '',
        curator_name: '', curator_email: '', royalty_terms: '', audit_frequency_months: 12,
        onboarding_date: '', brandbook_version: '', knowledge_library_url: '', is_new_partner: false,
      });
      load();
    } catch (e) {
      setError(getApiErrorMessage(e));
    }
  };

  const totals = useMemo(() => {
    return profiles.reduce((acc, p) => {
      acc.profiles += 1;
      acc.overdue += Number(p.stats?.overdue_items || 0);
      acc.open += Number(p.stats?.open_strict_findings || 0);
      acc.verification += Number(p.stats?.pending_verification_items || 0);
      return acc;
    }, { profiles: 0, overdue: 0, open: 0, verification: 0 });
  }, [profiles]);

  return (
    <div>
      <div className="page-header">
        <h1>Франчайзи · карточки партнёров</h1>
        <p>
          В карточке франчайзи теперь собирается не только договорной контекст, но и история Индекса соответствия,
          следующий аудит, незакрытые КН/ЗН и текущий статус эскалации.
        </p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{totals.profiles}</div><div className="stat-label">Карточек франчайзи</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#C0392B' }}>{totals.open}</div><div className="stat-label">Открытых КН/ЗН</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#c2410c' }}>{totals.overdue}</div><div className="stat-label">Просроченных пунктов</div></div>
        <div className="stat-card"><div className="stat-value" style={{ color: '#2563eb' }}>{totals.verification}</div><div className="stat-label">На верификации</div></div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><div className="card-title">Привязать профиль франчайзи к компании</div></div>
        <div className="card-body">
          <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Компания</label><select className="form-control" value={form.company_id} onChange={e => setForm({ ...form, company_id: e.target.value })} required><option value="">Выберите компанию</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
              <div className="form-group"><label className="form-label">Код франчайзи</label><input className="form-control" value={form.franchise_code} onChange={e => setForm({ ...form, franchise_code: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">№ договора</label><input className="form-control" value={form.contract_number} onChange={e => setForm({ ...form, contract_number: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Начало договора</label><input type="date" className="form-control" value={form.contract_start} onChange={e => setForm({ ...form, contract_start: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Окончание договора</label><input type="date" className="form-control" value={form.contract_end} onChange={e => setForm({ ...form, contract_end: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Частота аудита, мес.</label><input type="number" className="form-control" value={form.audit_frequency_months} onChange={e => setForm({ ...form, audit_frequency_months: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Куратор сети</label><input className="form-control" value={form.curator_name} onChange={e => setForm({ ...form, curator_name: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Email куратора</label><input className="form-control" value={form.curator_email} onChange={e => setForm({ ...form, curator_email: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Дата старта операционной деятельности</label><input type="date" className="form-control" value={form.onboarding_date} onChange={e => setForm({ ...form, onboarding_date: e.target.value })} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label className="form-label">Условия роялти</label><textarea className="form-control" rows={2} value={form.royalty_terms} onChange={e => setForm({ ...form, royalty_terms: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">Версия брендбука</label><input className="form-control" value={form.brandbook_version} onChange={e => setForm({ ...form, brandbook_version: e.target.value })} /></div>
              <div className="form-group"><label className="form-label">URL библиотеки знаний</label><input className="form-control" value={form.knowledge_library_url} onChange={e => setForm({ ...form, knowledge_library_url: e.target.value })} /></div>
            </div>
            <label className="form-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={form.is_new_partner} onChange={e => setForm({ ...form, is_new_partner: e.target.checked })} /> Новый франчайзи (первые 2 года)</label>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn btn-primary" type="submit">Сохранить профиль</button></div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Реестр франчайзи</div></div>
        <div className="card-body table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Компания</th>
                <th>Код</th>
                <th>Текущий индекс</th>
                <th>Следующий аудит</th>
                <th>Открытые КН/ЗН</th>
                <th>Просрочка</th>
                <th>Эскалация</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {profiles.length ? profiles.map((p) => (
                <React.Fragment key={p.id}>
                  <tr>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.company?.name || '—'}</div>
                      <div style={{ color: '#667085', fontSize: 12 }}>{p.contract_number || 'Без договора'}</div>
                    </td>
                    <td>{p.franchise_code || '—'}</td>
                    <td>{p.stats?.current_compliance_index != null ? `${p.stats.current_compliance_index}` : '—'}{p.stats?.current_rating_band ? <div style={{ color: '#667085', fontSize: 12 }}>{p.stats.current_rating_band}</div> : null}</td>
                    <td>{fmtDate(p.stats?.next_audit_due)}</td>
                    <td>{p.stats?.open_strict_findings || 0}</td>
                    <td>{p.stats?.overdue_items || 0}</td>
                    <td>{escalationLabels[p.stats?.max_escalation] || p.stats?.max_escalation || 'Нет'}</td>
                    <td><div style={{ display: 'flex', gap: 8 }}><Link className="btn btn-primary btn-sm" to={`/franchise/partners/${p.company?.id || p.company_id}`}>Карточка</Link><button className="btn btn-outline btn-sm" onClick={() => setExpandedId(expandedId === p.id ? null : p.id)}>{expandedId === p.id ? 'Скрыть' : 'Открыть'}</button></div></td>
                  </tr>
                  {expandedId === p.id ? (
                    <tr>
                      <td colSpan={8}>
                        <div style={{ display: 'grid', gap: 16 }}>
                          <div className="stats-grid" style={{ marginTop: 8 }}>
                            <div className="stat-card"><div className="stat-value">{p.stats?.franchise_audits_count || 0}</div><div className="stat-label">Аудитов</div></div>
                            <div className="stat-card"><div className="stat-value">{p.stats?.acts_count || 0}</div><div className="stat-label">Актов</div></div>
                            <div className="stat-card"><div className="stat-value">{p.stats?.interviews_count || 0}</div><div className="stat-label">Собеседований</div></div>
                            <div className="stat-card"><div className="stat-value">{p.stats?.notices_count || 0}</div><div className="stat-label">Уведомлений</div></div>
                          </div>

                          <div className="dashboard-grid">
                            <div className="card">
                              <div className="card-header"><div className="card-title">Контур партнёра</div></div>
                              <div className="card-body" style={{ display: 'grid', gap: 8 }}>
                                <div><strong>Куратор:</strong> {p.curator_name || '—'}</div>
                                <div><strong>Email:</strong> {p.curator_email || '—'}</div>
                                <div><strong>Частота аудита:</strong> {p.stats?.recommended_frequency_months || p.audit_frequency_months || '—'} мес.</div>
                                <div><strong>Последний аудит:</strong> {fmtDate(p.stats?.latest_audit_date)}</div>
                                <div><strong>Следующий аудит:</strong> {fmtDate(p.stats?.next_audit_due)}</div>
                                <div><strong>Последнее уведомление:</strong> {fmtDate(p.stats?.latest_notice_start)}</div>
                                <div><strong>Срок предупреждения:</strong> {p.stats?.latest_notice_lead_days != null ? `${p.stats.latest_notice_lead_days} дн.` : '—'}</div>
                              </div>
                            </div>

                            <div className="card">
                              <div className="card-header"><div className="card-title">История рейтинга</div></div>
                              <div className="card-body table-wrap">
                                <table className="table">
                                  <thead>
                                    <tr>
                                      <th>Акт</th>
                                      <th>Дата</th>
                                      <th>ИС</th>
                                      <th>Оценка</th>
                                      <th>КН/ЗН/НН</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(p.stats?.rating_history || []).length ? (
                                      p.stats.rating_history.map((row) => (
                                        <tr key={row.act_id}>
                                          <td>{row.act_number || '—'}</td>
                                          <td>{fmtDate(row.date_end)}</td>
                                          <td>{row.compliance_index ?? '—'}</td>
                                          <td>{row.rating_band || '—'}</td>
                                          <td>{row.critical_count || 0} / {row.significant_count || 0} / {row.minor_count || 0}</td>
                                        </tr>
                                      ))
                                    ) : (
                                      <tr><td colSpan={5}>История рейтинга пока не сформирована.</td></tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </React.Fragment>
              )) : <tr><td colSpan={8}>Пока нет профилей франчайзи.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
