import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckSquare, FolderKanban, ShieldCheck, Users } from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { useManagementWorkspace } from '../hooks/useData';

const BLOCKS = [
  { title: 'Шаблоны аудитов', description: 'Готовые основы проверки: вопросы, чек-листы и критерии оценки.', to: '/templates', icon: CheckSquare },
  { title: 'Компании', description: 'Список партнёров и площадок, с которыми работает система.', to: '/companies', icon: Building2 },
  { title: 'Команда', description: 'Пользователи, аудиторы и распределение ролей.', to: '/users', icon: Users },
  { title: 'Правила процесса', description: 'Как проходит аудит: шаги, обязательные проверки и контрольные точки.', to: '/procedure-control', icon: ShieldCheck },
];

export default function ManagementPage() {
  const managementState = useManagementWorkspace();
  const data = managementState.data || {};
  const summary = data.summary || {};

  return (
    <div className="workspace-page">
      <PageIntro
        eyebrow="Управление"
        title="Управление"
        description="Здесь настраивается база системы: шаблоны, компании, команда и правила прохождения аудита."
        aside={<div className="workspace-side-actions"><Link className="btn btn-primary" to="/templates">Открыть шаблоны</Link></div>}
      >
        <HelpText>
          «Схема процесса» — это путь аудита от старта до завершения. «Правила процесса» — место, где настраиваются шаги, обязательные проверки и переходы между этапами.
        </HelpText>
        <QuickActions>
          <Link className="btn btn-outline" to="/procedure-workflow"><FolderKanban size={15} /> Схема процесса</Link>
          <Link className="btn btn-outline" to="/auditor-pool"><Users size={15} /> Команда аудита</Link>
        </QuickActions>
      </PageIntro>

      {managementState.error ? <div className="alert alert-error">{managementState.error}</div> : null}

      <div className="workspace-stats-grid">
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.templates_count || 0}</div><div className="workspace-stat-label">Шаблоны</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.companies_count || 0}</div><div className="workspace-stat-label">Компании</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.team_count || 0}</div><div className="workspace-stat-label">Команда</div></div>
        <div className="workspace-stat"><div className="workspace-stat-value">{summary.workflow_states_count || 0}</div><div className="workspace-stat-label">Этапы процесса</div></div>
      </div>

      <div className="workspace-link-grid" style={{ marginBottom: 16 }}>
        {BLOCKS.map((block) => {
          const Icon = block.icon;
          return (
            <Link key={block.to} to={block.to} className="workspace-link-card">
              <div className="workspace-link-icon"><Icon size={18} /></div>
              <div>
                <div className="workspace-link-title">{block.title}</div>
                <div className="workspace-muted">{block.description}</div>
              </div>
            </Link>
          );
        })}
      </div>

      <div className="workspace-grid-two">
        <div className="card">
          <div className="card-header"><div className="card-title">Недавно обновлённые шаблоны</div><Badge variant="info">{(data.highlights?.templates_recent || []).length}</Badge></div>
          <div className="card-body workspace-list">
            {(data.highlights?.templates_recent || []).length === 0 ? <div className="workspace-empty-state"><div className="workspace-empty-state-title">Шаблоны ещё не добавлены</div><div className="workspace-empty-state-text">Создайте первый шаблон, чтобы команда работала по одной и той же структуре проверки.</div><Link className="btn btn-outline btn-sm" to="/templates">Открыть шаблоны</Link></div> : data.highlights.templates_recent.map((item) => (
              <Link key={item.id} to="/templates" className="workspace-list-item">
                <div><div className="workspace-item-title">{item.name}</div><div className="workspace-muted">Статус: {item.status || 'draft'}</div></div>
                <Badge variant="neutral">Шаблон</Badge>
              </Link>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-header"><div className="card-title">Команда</div><Badge variant="neutral">{summary.auditors_count || 0} аудиторов</Badge></div>
          <div className="card-body workspace-list">
            {(data.highlights?.team_recent || []).length === 0 ? <div className="workspace-empty-state"><div className="workspace-empty-state-title">Команда пока не заполнена</div><div className="workspace-empty-state-text">Добавьте пользователей и аудиторов, чтобы назначать ответственных без ручной переписки.</div><Link className="btn btn-outline btn-sm" to="/users">Открыть команду</Link></div> : data.highlights.team_recent.map((item) => (
              <Link key={item.id} to="/users" className="workspace-list-item">
                <div><div className="workspace-item-title">{item.full_name}</div><div className="workspace-muted">{item.role}</div></div>
                <Badge variant="neutral">Пользователь</Badge>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
