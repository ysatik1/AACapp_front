import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ClipboardList, FileText, MessageCircle, Search } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { usePartners } from '../hooks/useData';
import { formatDate } from '../utils/formatters';

export default function FranchiseWorkspacePage() {
  const franchiseState = usePartners();
  const [activeTab, setActiveTab] = useState('audits');

  const data = franchiseState.data || {};
  const tabs = data.tabs || [];
  const profiles = data.profiles || [];
  const recentActivity = data.recent_activity || [];
  const summary = data.summary || {};
  const currentTab = useMemo(() => tabs.find((item) => item.key === activeTab) || tabs[0] || null, [tabs, activeTab]);

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Модуль франчайзи"
        title="Франчайзи"
        description="Вместо 15 разрозненных страниц модуль собирает партнёра в одну точку входа: профиль, связанные документы, коммуникацию, историю и рейтинги."
        aside={<div className="workspace-side-actions"><Link className="btn btn-primary" to="/franchise/profiles"><Building2 size={15} /> Открыть карточки партнёров</Link></div>}
      >
        <HelpText>
          Карточка партнёра — это главный контейнер контекста. Все документы ниже сгруппированы по смыслу, чтобы пользователь понимал, куда идти и зачем.
        </HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/franchise/search"><Search size={15} /> Поиск по документам</Link>
          <Link className="btn btn-outline" to="/franchise/meetings"><MessageCircle size={15} /> Коммуникация</Link>
          <Link className="btn btn-outline" to="/franchise/registry"><ClipboardList size={15} /> Реестр ПКПД</Link>
        </QuickActions>
      </PageIntro>

      {franchiseState.error ? <div className="alert alert-error">{franchiseState.error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.profiles_count || 0}</div><div className="workspace-stat-label">Карточки партнёров</div></div>
        <div className="workspace-stat workspace-stat-danger"><div className="workspace-stat-value">{summary.open_findings_count || 0}</div><div className="workspace-stat-label">Открытые предписания</div></div>
        <div className="workspace-stat workspace-stat-warning"><div className="workspace-stat-value">{summary.overdue_items_count || 0}</div><div className="workspace-stat-label">Просрочено</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.pending_objections_count || 0}</div><div className="workspace-stat-label">Возражения в работе</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.open_findings_count || 0}</div><div className="workspace-stat-label">Пункты для реестра</div><div className="workspace-stat-hint">Отсюда начинается контур ПКПД</div></div>
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header">
            <div className="card-title">Навигация по документам партнёра</div>
            <Badge variant="info">{tabs.length} вкладок</Badge>
          </div>
          <div className="card-body" style={{ display: 'grid', gap: 10 }}>
            <div className="workspace-chip-row">
              {tabs.map((tab) => (
                <button key={tab.key} className={`workspace-segment workspace-segment-compact ${activeTab === tab.key ? 'is-active' : ''}`} onClick={() => setActiveTab(tab.key)}>
                  {tab.label}
                </button>
              ))}
            </div>
            {currentTab ? (
              <div className="workspace-module-detail">
                <div style={{ fontWeight: 700, marginBottom: 6 }}>{currentTab.label}</div>
                <div className="workspace-muted" style={{ marginBottom: 10 }}>{currentTab.description}</div>
                <div className="workspace-link-grid">
                  <Link className="workspace-link-card" to="/franchise/profiles">Карточки партнёров</Link>
                  <Link className="workspace-link-card" to="/franchise/audits">Журнал аудитов</Link>
                  <Link className="workspace-link-card" to="/franchise/search">Поиск по документам</Link>
                  <Link className="workspace-link-card" to="/franchise/registry">Реестр ПКПД и устранения</Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Партнёры</div>
            <Link className="btn btn-ghost btn-sm" to="/franchise/profiles">Все карточки</Link>
          </div>
          <div className="card-body workspace-list">
            {franchiseState.loading ? <div className="workspace-empty">Загрузка…</div> : profiles.length === 0 ? <div className="workspace-empty">Карточки партнёров пока не заполнены.</div> : profiles.slice(0, 6).map((profile) => (
              <Link key={profile.company_id || profile.id} to={`/franchise/partners/${profile.company_id}`} className="workspace-list-item">
                <div>
                  <div className="workspace-item-title">{profile.company?.name || `Партнёр #${profile.id}`}</div>
                  <div className="workspace-muted">Следующий аудит: {formatDate(profile.stats?.next_due_date)} · Индекс: {profile.stats?.latest_index ?? '—'}</div>
                </div>
                <div className="workspace-chip-row">
                  <Badge variant="neutral">{profile.franchise_code || 'Профиль'}</Badge>
                  {(profile.stats?.prescriptions_overdue || 0) > 0 ? <Badge variant="danger">Просрочка</Badge> : null}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Последние активности по франчайзи</div>
          <Link className="btn btn-ghost btn-sm" to="/franchise/audits">Открыть журнал</Link>
        </div>
        <div className="card-body workspace-list">
          {franchiseState.loading ? <div className="workspace-empty">Загрузка…</div> : recentActivity.length === 0 ? <div className="workspace-empty">По партнёрам пока нет запусков аудита.</div> : recentActivity.map((item) => (
            <Link key={item.id} to={item.to} className="workspace-list-item">
              <div>
                <div className="workspace-item-title">{item.title}</div>
                <div className="workspace-muted">{item.company_name || 'Без компании'} · {formatDate(item.scheduled_date || item.updated_at)}</div>
              </div>
              <div className="workspace-chip-row">
                <Badge variant="info"><ClipboardList size={12} /> Аудит</Badge>
                <Badge variant="neutral"><FileText size={12} /> Контекст партнёра</Badge>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
