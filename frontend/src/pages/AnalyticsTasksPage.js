import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  AlertTriangle, CheckCircle2, Clock, ClipboardList, Filter, 
  Plus, Search, TrendingUp, Users, Calendar, BarChart3 
} from 'lucide-react';
import PageIntro, { HelpText, QuickActions } from '../components/ui/PageIntro';
import Badge from '../components/ui/Badge';
import { formatDate, getStatusVariant } from '../utils/formatters';
import api from '../api.index';
import { useAuth } from '../store/AuthContext';

function DashboardStat({ value, label, tone = 'default', icon: Icon }) {
  return (
    <div className={`workspace-stat ${tone !== 'default' ? `workspace-stat-${tone}` : ''}`}>
      {Icon && (
        <div className="workspace-stat-icon">
          <Icon size={24} />
        </div>
      )}
      <div className="workspace-stat-value">{value}</div>
      <div className="workspace-stat-label">{label}</div>
    </div>
  );
}

function TaskStatusBadge({ status }) {
  const statusLabels = {
    'new': 'Новая',
    'in_progress': 'В работе',
    'clarification_needed': 'Требует уточнения',
    'approved': 'Согласовано',
    'in_development': 'В разработке',
    'completed': 'Завершено',
    'cancelled': 'Отменено'
  };

  const statusVariants = {
    'new': 'neutral',
    'in_progress': 'info',
    'clarification_needed': 'warning',
    'approved': 'success',
    'in_development': 'info',
    'completed': 'success',
    'cancelled': 'danger'
  };

  return (
    <Badge variant={statusVariants[status] || 'neutral'}>
      {statusLabels[status] || status}
    </Badge>
  );
}

function PriorityBadge({ priority }) {
  const priorityLabels = {
    'low': 'Низкий',
    'normal': 'Обычный',
    'high': 'Высокий',
    'critical': 'Критический'
  };

  const priorityVariants = {
    'low': 'neutral',
    'normal': 'info',
    'high': 'warning',
    'critical': 'danger'
  };

  return (
    <Badge variant={priorityVariants[priority] || 'neutral'}>
      {priorityLabels[priority] || priority}
    </Badge>
  );
}

export default function AnalyticsTasksPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const canManageTemplates = user?.role === 'admin' || user?.role === 'auditor';
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    my_tasks_only: false,
    overdue_only: false
  });
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadDashboard();
    loadTasks();
  }, [filters]);

  const loadDashboard = async () => {
    try {
      const response = await api.get('/analytics/dashboard');
      setDashboardData(response.data);
    } catch (error) {
      console.error('Ошибка загрузки дашборда:', error);
    }
  };

  const loadTasks = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);
      if (filters.my_tasks_only) params.append('my_tasks_only', 'true');
      if (filters.overdue_only) params.append('overdue_only', 'true');
      
      const response = await api.get(`/analytics/tasks?${params.toString()}`);
      setTasks(response.data.tasks || []);
    } catch (error) {
      console.error('Ошибка загрузки задач:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTask = () => {
    navigate('/analytics/tasks/new');
  };

  const stats = dashboardData?.statistics || {};
  const statusDist = dashboardData?.status_distribution || [];
  const priorityDist = dashboardData?.priority_distribution || [];
  const topCustomers = dashboardData?.top_customers || [];

  const filteredTasks = tasks.filter(task => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      return (
        task.title?.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query) ||
        task.customer?.full_name?.toLowerCase().includes(query)
      );
    }
    return true;
  });

  const getDeadlineStatus = (deadline) => {
    if (!deadline) return null;
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const daysUntil = Math.ceil((deadlineDate - now) / (1000 * 60 * 60 * 24));
    
    if (daysUntil < 0) return 'overdue';
    if (daysUntil <= 3) return 'soon';
    return 'ok';
  };

  return (
    <div className="workspace-container">
      <PageIntro
        title="Модуль аналитики"
        description="Управление аналитическими задачами и сбор требований"
        icon={BarChart3}
      >
        <QuickActions>
          <button className="btn btn-primary" onClick={handleCreateTask}>
            <Plus size={18} />
            Создать задачу
          </button>
          {canManageTemplates ? (
            <Link className="btn btn-outline" to="/analytics/templates">
              <ClipboardList size={18} />
              Шаблоны форм
            </Link>
          ) : null}
        </QuickActions>
      </PageIntro>

      {/* Статистика */}
      <div className="workspace-stats-grid">
        <DashboardStat
          value={stats.total_tasks || 0}
          label="Всего задач"
          icon={ClipboardList}
        />
        <DashboardStat
          value={stats.in_progress || 0}
          label="В работе"
          tone="info"
          icon={Clock}
        />
        <DashboardStat
          value={stats.clarification_needed || 0}
          label="Требуют уточнения"
          tone="warning"
          icon={AlertTriangle}
        />
        <DashboardStat
          value={stats.completed || 0}
          label="Завершено"
          tone="success"
          icon={CheckCircle2}
        />
        <DashboardStat
          value={stats.overdue || 0}
          label="Просрочено"
          tone="danger"
          icon={AlertTriangle}
        />
        <DashboardStat
          value={stats.avg_completion_days || 0}
          label="Средний срок (дней)"
          icon={TrendingUp}
        />
      </div>

      {/* Фильтры */}
      <div className="workspace-section">
        <div className="workspace-section-header">
          <h2 className="workspace-section-title">Аналитические задачи</h2>
        </div>

        <div className="workspace-filters">
          <div className="workspace-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Поиск по задачам..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="workspace-filter-select"
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          >
            <option value="">Все статусы</option>
            <option value="new">Новая</option>
            <option value="in_progress">В работе</option>
            <option value="clarification_needed">Требует уточнения</option>
            <option value="approved">Согласовано</option>
            <option value="in_development">В разработке</option>
            <option value="completed">Завершено</option>
          </select>

          <select
            className="workspace-filter-select"
            value={filters.priority}
            onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
          >
            <option value="">Все приоритеты</option>
            <option value="low">Низкий</option>
            <option value="normal">Обычный</option>
            <option value="high">Высокий</option>
            <option value="critical">Критический</option>
          </select>

          <label className="workspace-filter-checkbox">
            <input
              type="checkbox"
              checked={filters.my_tasks_only}
              onChange={(e) => setFilters({ ...filters, my_tasks_only: e.target.checked })}
            />
            Мои задачи
          </label>

          <label className="workspace-filter-checkbox">
            <input
              type="checkbox"
              checked={filters.overdue_only}
              onChange={(e) => setFilters({ ...filters, overdue_only: e.target.checked })}
            />
            Просроченные
          </label>
        </div>

        {/* Список задач */}
        {loading ? (
          <div className="workspace-loading">Загрузка...</div>
        ) : filteredTasks.length === 0 ? (
          <div className="workspace-empty-state">
            <div className="workspace-empty-state-title">Задачи не найдены</div>
            <div className="workspace-empty-state-text">
              Создайте новую задачу или измените фильтры
            </div>
            <button className="btn btn-primary btn-sm" onClick={handleCreateTask}>
              <Plus size={18} />
              Создать задачу
            </button>
          </div>
        ) : (
          <div className="workspace-table-wrapper">
            <table className="workspace-table">
              <thead>
                <tr>
                  <th>Задача</th>
                  <th>Заказчик</th>
                  <th>Аналитик</th>
                  <th>Статус</th>
                  <th>Приоритет</th>
                  <th>Дедлайн</th>
                  <th>Прогресс</th>
                  <th>Дата создания</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map((task) => {
                  const deadlineStatus = getDeadlineStatus(task.deadline);
                  return (
                    <tr
                      key={task.id}
                      className="workspace-table-row-clickable"
                      onClick={() => navigate(`/analytics/tasks/${task.id}`)}
                    >
                      <td>
                        <div className="workspace-table-primary">{task.title}</div>
                        {task.description && (
                          <div className="workspace-table-secondary">
                            {task.description.substring(0, 100)}
                            {task.description.length > 100 ? '...' : ''}
                          </div>
                        )}
                      </td>
                      <td>{task.customer?.full_name || '—'}</td>
                      <td>{task.analyst?.full_name || 'Не назначен'}</td>
                      <td>
                        <TaskStatusBadge status={task.status} />
                      </td>
                      <td>
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td>
                        {task.deadline ? (
                          <div className="workspace-deadline">
                            <span className={`workspace-deadline-${deadlineStatus}`}>
                              <Calendar size={14} />
                              {formatDate(task.deadline)}
                            </span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <div className="workspace-progress">
                          <div className="workspace-progress-bar">
                            <div
                              className="workspace-progress-fill"
                              style={{ width: `${task.completion_percentage || 0}%` }}
                            />
                          </div>
                          <span className="workspace-progress-label">
                            {task.completion_percentage || 0}%
                          </span>
                        </div>
                      </td>
                      <td>{formatDate(task.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Дополнительная статистика */}
      {dashboardData && (
        <div className="workspace-grid workspace-grid-2">
          {/* Топ заказчиков */}
          <div className="workspace-section">
            <div className="workspace-section-header">
              <h3 className="workspace-section-title">Топ-5 заказчиков</h3>
            </div>
            <div className="workspace-list">
              {topCustomers.map((customer) => (
                <div key={customer.id} className="workspace-list-item">
                  <div className="workspace-list-item-content">
                    <div className="workspace-list-item-title">{customer.name}</div>
                    <div className="workspace-list-item-meta">
                      {customer.task_count} задач
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Распределение по статусам */}
          <div className="workspace-section">
            <div className="workspace-section-header">
              <h3 className="workspace-section-title">Распределение по статусам</h3>
            </div>
            <div className="workspace-list">
              {statusDist.map((item) => (
                <div key={item.status} className="workspace-list-item">
                  <div className="workspace-list-item-content">
                    <TaskStatusBadge status={item.status} />
                    <div className="workspace-list-item-meta">
                      {item.count} задач
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
