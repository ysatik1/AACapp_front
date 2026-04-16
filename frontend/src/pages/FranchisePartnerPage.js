import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Building2, CalendarDays, FileText, MessageCircle, Route, ShieldAlert } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { useFranchisePartner } from '../hooks/useData';
import { formatDate } from '../utils/formatters';

const TAB_META = {
  audits: { label: 'Аудиты', hint: 'Все проверки партнёра: статус, даты и ответственные.' },
  acts: { label: 'Акты и предписания', hint: 'Официальные документы по итогам проверок и обязательным действиям.' },
  objections: { label: 'Возражения', hint: 'Ответы партнёра на выводы акта и спорные пункты.' },
  programs: { label: 'Планы и программы', hint: 'Годовой план, программа проверки и маршрут проведения.' },
  communication: { label: 'Коммуникация', hint: 'Уведомления, письма, встречи и подтверждения отправки.' },
  history: { label: 'История и рейтинг', hint: 'Динамика индекса соответствия, этапы и последние изменения.' },
};

function EmptyState({ title, text, actionTo, actionLabel }) {
  return (
    <div className="workspace-empty-state">
      <div className="workspace-empty-state-title">{title}</div>
      <div className="workspace-empty-state-text">{text}</div>
      {actionTo && actionLabel ? <Link className="btn btn-outline btn-sm" to={actionTo}>{actionLabel}</Link> : null}
    </div>
  );
}

function DocumentHealthCard({ title, exists, status, date }) {
  return (
    <div className="workspace-next-step">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ fontWeight: 700 }}>{title}</div>
        <Badge variant={exists ? 'success' : 'neutral'}>{exists ? 'Есть' : 'Нет'}</Badge>
      </div>
      <div className="workspace-muted" style={{ marginTop: 6 }}>{status || '—'}</div>
      <div className="workspace-muted" style={{ marginTop: 4 }}>{date ? formatDate(date, 'datetime') : 'Дата не зафиксирована'}</div>
    </div>
  );
}

export default function FranchisePartnerPage() {
  const { companyId } = useParams();
  const partnerState = useFranchisePartner(companyId);
  const [activeTab, setActiveTab] = useState('audits');
  const data = partnerState.data || {};
  const partner = data.partner || {};
  const summary = data.summary || {};
  const tabs = data.tabs || {};
  const recentActivity = data.recent_activity || [];
  const process = data.process || {};
  const processDocs = process.documents || {};
  const processActions = process.next_actions || [];
  const tabKeys = Object.keys(TAB_META);
  const currentItems = tabs[activeTab] || [];
  const title = partner.company?.name || `Партнёр #${companyId}`;
  const subtitle = useMemo(() => {
    const parts = [];
    if (partner.franchise_code) parts.push(`Код: ${partner.franchise_code}`);
    if (partner.contract_number) parts.push(`Договор: ${partner.contract_number}`);
    if (process.rating?.rating_band) parts.push(`Рейтинг: ${process.rating.rating_band}`);
    return parts.join(' · ');
  }, [partner, process.rating]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Карточка партнёра"
        title={title}
        description={subtitle || 'Здесь в одном месте собраны проверки, официальные документы, переписка и история партнёра.'}
        aside={<div className="workspace-side-actions"><Link className="btn btn-primary" to="/franchise/profiles"><Building2 size={15} /> Ко всем партнёрам</Link></div>}
      >
        <HelpText>Не нужно искать данные по разным страницам. Выбирайте вкладку по смыслу: проверки, официальные документы, переписка или история. Верхние блоки показывают, где партнёр находится по регламенту прямо сейчас.</HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/franchise/search"><FileText size={15} /> Поиск документов</Link>
          <Link className="btn btn-outline" to="/franchise/meetings"><MessageCircle size={15} /> Общая коммуникация</Link>
          <Link className="btn btn-outline" to="/franchise/registry"><Route size={15} /> Реестр ПКПД</Link>
        </QuickActions>
      </PageIntro>

      {partnerState.error ? <div className="alert alert-error">{partnerState.error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.audits_count || 0}</div><div className="workspace-stat-label">Аудиты</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{process.rating?.index_value ?? '—'}</div><div className="workspace-stat-label">Индекс соответствия</div><div className="workspace-stat-hint">Последняя зафиксированная оценка</div></div>
        <div className="workspace-stat workspace-stat-warning"><div className="workspace-stat-value">{summary.prescriptions_count || 0}</div><div className="workspace-stat-label">Предписания / ПКПД</div></div>
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{summary.open_escalations_count || 0}</div><div className="workspace-stat-label">Эскалации</div><div className="workspace-stat-hint">Открытые случаи невыполнения</div></div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Профиль и текущее состояние</div><Badge variant="info">{process.current_stage_label || 'Без этапа'}</Badge></div>
          <div className="card-body" style={{ display: 'grid', gap: 8 }}>
            <div><strong>Компания:</strong> {partner.company?.legal_name || partner.company?.name || '—'}</div>
            <div><strong>Куратор:</strong> {partner.curator_name || '—'}</div>
            <div><strong>Email:</strong> {partner.curator_email || partner.company?.email || '—'}</div>
            <div><strong>Следующая проверка:</strong> {formatDate(partner.stats?.next_due_date)}</div>
            <div><strong>Последняя проверка:</strong> {formatDate(partner.stats?.last_audit_date)}</div>
            <div><strong>Режим контроля:</strong> {process.control_mode?.label || '—'}</div>
            <div><strong>Текущий этап:</strong> {process.current_stage_label || '—'}</div>
            <div><strong>Рейтинг:</strong> {process.rating?.rating_band || '—'}</div>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><div className="card-title">Что нужно сделать дальше</div><Badge variant="warning">{processActions.length}</Badge></div>
          <div className="card-body workspace-list">
            {partnerState.loading ? <div className="workspace-list"><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div></div> : processActions.length === 0 ? <EmptyState title="Сейчас нет срочных шагов" text="По последнему аудиту нет пропущенных обязательных действий. Можно смотреть историю, рейтинг и документы." actionTo="/franchise/search" actionLabel="Открыть поиск документов" /> : processActions.map((item) => (
              <Link key={item.key} to={item.to || '/franchise'} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.text}</div>
                </div>
                <div className="workspace-chip-row">
                  {item.due_date ? <div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.due_date)}</div> : null}
                  <Badge variant={item.tone || 'info'}>{item.tone === 'danger' ? 'Критично' : item.tone === 'warning' ? 'Важно' : 'Далее'}</Badge>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Процесс и обязательные документы</div><Badge variant="neutral">Официальный контур</Badge></div>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          <div className="workspace-action-grid">
            {(process.stage_timeline || []).map((item) => (
              <div key={item.key} className="workspace-link-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <div className="workspace-item-title">{item.label}</div>
                  <Badge variant={item.done ? 'success' : (process.current_stage === item.key ? 'warning' : 'neutral')}>{item.done ? 'Готово' : (process.current_stage === item.key ? 'Текущий' : 'Далее')}</Badge>
                </div>
                <div className="workspace-muted" style={{ marginTop: 6 }}>{item.note || '—'}</div>
                {item.date ? <div className="workspace-muted" style={{ marginTop: 6 }}>{formatDate(item.date, 'datetime')}</div> : null}
              </div>
            ))}
          </div>
          <div className="workspace-action-grid">
            <DocumentHealthCard title="Приказ о проверке" exists={!!processDocs.order?.exists} status={processDocs.order?.status} date={processDocs.order?.date} />
            <DocumentHealthCard title="Уведомление" exists={!!processDocs.notice?.exists} status={processDocs.notice?.status} date={processDocs.notice?.date} />
            <DocumentHealthCard title="Программа аудита" exists={!!processDocs.program?.exists} status={processDocs.program?.status} date={processDocs.program?.date} />
            <DocumentHealthCard title="Итоговый акт / отчёт" exists={!!processDocs.act?.exists} status={processDocs.act?.status} date={processDocs.act?.date} />
            <DocumentHealthCard title="Предписание / ПКПД" exists={!!processDocs.corrective?.exists} status={processDocs.corrective?.status} date={processDocs.corrective?.date} />
            <DocumentHealthCard title="Отчёт об устранении" exists={!!processDocs.remediation?.exists} status={processDocs.remediation?.status} date={processDocs.remediation?.date} />
            <DocumentHealthCard title="Реестр устранения" exists={!!processDocs.registry?.exists} status={processDocs.registry?.status} date={processDocs.registry?.date} />
          </div>
          <div className="workspace-link-grid">
            <Link className="workspace-link-card" to={process.audit_id ? `/audits/${process.audit_id}?tab=documents` : '/franchise/registry'}>Открыть документы по последнему аудиту</Link>
            <Link className="workspace-link-card" to="/franchise/registry">Открыть реестр ПКПД и устранения</Link>
            <Link className="workspace-link-card" to="/franchise/objections">Открыть возражения и разногласия</Link>
          </div>
        </div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Риски и история по аудиту</div><Badge variant="warning">{process.findings?.open_issues_count || 0} открыто</Badge></div>
          <div className="card-body workspace-list">
            {(process.findings?.top_open_items || []).length === 0 ? <EmptyState title="Открытых пунктов немного или нет" text="Когда по последнему аудиту будут незакрытые замечания, они появятся здесь с уровнем риска и сроком." actionTo={`/franchise/partners/${companyId}`} actionLabel="Обновить карточку" /> : (process.findings?.top_open_items || []).map((item) => (
              <Link key={item.id} to={`/audits/${process.audit_id}?tab=issues`} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.risk} · {item.status}</div>
                </div>
                <div className="workspace-date-pill"><ShieldAlert size={14} /> {item.due_date ? formatDate(item.due_date) : 'Без срока'}</div>
              </Link>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-header"><div className="card-title">Последняя активность</div></div>
          <div className="card-body workspace-list">
            {partnerState.loading ? <div className="workspace-list"><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div></div> : recentActivity.length === 0 ? <EmptyState title="По партнёру пока нет недавних изменений" text="Когда появятся новые проверки, письма или оценки, вы увидите их здесь в хронологическом порядке." actionTo="/franchise/profiles" actionLabel="Ко всем партнёрам" /> : recentActivity.slice(0, 5).map((item) => (
              <Link key={item.id} to={item.to || '/franchise'} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.meta || item.company_name}</div>
                </div>
                <div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.date || item.updated_at, 'datetime')}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Документы партнёра</div></div>
        <div className="card-body" style={{ display: 'grid', gap: 16 }}>
          <div className="workspace-chip-row">
            {tabKeys.map((key) => (
              <button key={key} className={`workspace-segment workspace-segment-compact ${activeTab === key ? 'is-active' : ''}`} onClick={() => setActiveTab(key)}>
                {TAB_META[key].label}
                <span className="workspace-segment-count">{(tabs[key] || []).length}</span>
              </button>
            ))}
          </div>
          <div className="workspace-muted">{TAB_META[activeTab].hint}</div>
          <div className="workspace-list">
            {partnerState.loading ? <div className="workspace-list"><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div><div className="workspace-skeleton-row"><div className="workspace-skeleton-line workspace-skeleton-line-lg" /><div className="workspace-skeleton-line" /></div></div> : currentItems.length === 0 ? <EmptyState title="В этой вкладке пока ничего нет" text="Когда по партнёру появятся документы этого типа, они автоматически соберутся здесь." actionTo="/franchise/search" actionLabel="Открыть поиск документов" /> : currentItems.map((item) => (
              <Link key={item.id} to={item.to || (item.audit_id ? `/audits/${item.audit_id}` : '/franchise')} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{item.title}</div>
                  <div className="workspace-muted">{item.meta || '—'}</div>
                </div>
                <div className="workspace-chip-row"><div className="workspace-date-pill"><CalendarDays size={14} /> {formatDate(item.date)}</div><Badge variant="neutral">{item.status || 'документ'}</Badge></div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
