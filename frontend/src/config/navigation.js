import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  MessageCircle,
  CheckSquare,
  Building2,
  FileText,
  Users,
  ShieldCheck,
  FolderKanban,
  Bell,
  Search,
  AlertTriangle,
  Briefcase,
  BarChart3,
} from 'lucide-react';

export const APP_MODULES = [
  {
    key: 'dashboard',
    label: 'Главная',
    to: '/dashboard',
    icon: LayoutDashboard,
    description: 'Единая точка входа: внимание, активные процессы, календарь и последние события.',
    children: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/my-work', label: 'Моя работа', icon: Briefcase },
    ],
  },
  {
    key: 'audits',
    label: 'Аудиты',
    to: '/audits',
    icon: ClipboardList,
    description: 'Основной контур операционной работы: список аудитов, календарь, заявки и назначения.',
    children: [
      { to: '/audits', label: 'Список аудитов', icon: ClipboardList },
      { to: '/audit-calendar', label: 'Календарь', icon: CalendarDays },
      { to: '/requests', label: 'Запросы на аудит', icon: MessageCircle },
      { to: '/assignment-notifications', label: 'Мои задания', icon: Bell, roles: ['admin', 'auditor'] },
    ],
  },
  {
    key: 'franchise',
    label: 'Франчайзи',
    to: '/franchise',
    icon: Building2,
    description: 'Карточки партнёров и все связанные документы собраны в одном модуле.',
    children: [
      { to: '/franchise', label: 'Обзор модуля', icon: Building2 },
      { to: '/franchise/profiles', label: 'Карточки партнёров', icon: Users },
      { to: '/franchise/audits', label: 'Аудиты', icon: ClipboardList },
      { to: '/franchise/prescriptions', label: 'Предписания & акты', icon: ShieldCheck },
      { to: '/franchise/objections', label: 'Возражения', icon: MessageCircle, roles: ['admin', 'auditor', 'customer'] },
      { to: '/franchise/programs', label: 'Программы & планы', icon: FolderKanban },
      { to: '/franchise/meetings', label: 'Коммуникация', icon: MessageCircle },
      { to: '/franchise/rating-history', label: 'История & рейтинги', icon: FileText },
      { to: '/franchise/archive', label: 'Архив & retention', icon: FolderKanban, roles: ['admin', 'auditor'] },
    ],
  },
  {
    key: 'analytics',
    label: 'Аналитика',
    to: '/analytics/tasks',
    icon: BarChart3,
    description: 'Модуль аналитики: сбор требований, формы-опросники, дашборд задач.',
    roles: ['admin', 'auditor', 'analyst', 'customer'],
    children: [
      { to: '/analytics/tasks', label: 'Аналитические задачи', icon: ClipboardList, roles: ['admin', 'auditor', 'analyst', 'customer'] },
      { to: '/analytics/templates', label: 'Шаблоны форм', icon: FileText, roles: ['admin', 'auditor'] },
    ],
  },
  {
    key: 'management',
    label: 'Управление',
    to: '/management',
    icon: ShieldCheck,
    description: 'Системные сущности, шаблоны, команда и процедура.',
    children: [
      { to: '/management', label: 'Обзор управления', icon: ShieldCheck },
      { to: '/templates', label: 'Шаблоны аудитов', icon: CheckSquare, roles: ['admin', 'auditor'] },
      { to: '/companies', label: 'Компании', icon: Building2, roles: ['admin', 'auditor'] },
      { to: '/users', label: 'Команда', icon: Users, roles: ['admin'] },
      { to: '/auditor-pool', label: 'Аудиторы', icon: Users, roles: ['admin', 'auditor'] },
      { to: '/procedure-workflow', label: 'Контур процедуры', icon: FolderKanban, roles: ['admin', 'auditor'] },
      { to: '/procedure-control', label: 'Настройки процедуры', icon: ShieldCheck, roles: ['admin', 'auditor'] },
    ],
  },
];

export const UTILITY_LINKS = [
  { to: '/issues', label: 'Замечания', icon: AlertTriangle, roles: ['admin', 'auditor', 'customer'] },
  { to: '/corrective-actions', label: 'Корректирующие действия', icon: CheckSquare, roles: ['admin', 'auditor', 'customer'] },
  { to: '/search', label: 'Поиск', icon: Search, roles: ['admin', 'auditor', 'customer'] },
  { to: '/security', label: 'Безопасность', icon: ShieldCheck, roles: ['admin', 'auditor', 'customer'] },
];

const DYNAMIC_ROUTE_PATTERNS = [
  { pattern: /^\/audits\/(\d+)$/, label: (m) => `Аудит #${m[1]}` },
  { pattern: /^\/requests\/(\d+)$/, label: (m) => `Заявка #${m[1]}` },
  { pattern: /^\/franchise\/partners\/(\d+)$/, label: (m) => `Партнёр #${m[1]}` },
  { pattern: /^\/franchise\/audits\/(\d+)\/flow$/, label: (m) => `Master-flow аудита #${m[1]}` },
  { pattern: /^\/franchise\/archive$/, label: () => 'Архив франчайзинговых аудитов' },
  { pattern: /^\/analytics\/tasks\/(\d+)$/, label: (m) => `Задача #${m[1]}` },
  { pattern: /^\/analytics\/tasks$/, label: () => 'Аналитические задачи' },
  { pattern: /^\/analytics\/templates$/, label: () => 'Шаблоны форм' },
  { pattern: /^\/notifications$/, label: () => 'Уведомления' },
  { pattern: /^\/search$/, label: () => 'Глобальный поиск' },
  { pattern: /^\/issues$/, label: () => 'Замечания' },
  { pattern: /^\/corrective-actions$/, label: () => 'Корректирующие действия' },
  { pattern: /^\/security$/, label: () => 'Безопасность' },
];

export function itemVisibleForRole(item, role) {
  return !item.roles || item.roles.includes(role);
}

export function getVisibleModules(role) {
  return APP_MODULES.map((module) => ({
    ...module,
    children: (module.children || []).filter((item) => itemVisibleForRole(item, role)),
  })).filter((module) => !module.roles || module.roles.includes(role));
}

export function getCurrentModule(pathname, role) {
  const modules = getVisibleModules(role);
  return modules.find((module) => {
    const own = pathname === module.to || pathname.startsWith(`${module.to}/`);
    const child = module.children?.some((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    return own || child;
  }) || modules[0] || null;
}

function resolveRouteLabel(pathname, role) {
  const modules = getVisibleModules(role);
  for (const module of modules) {
    if (pathname === module.to) return module.label;
    const child = (module.children || []).find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    if (child) return child.label;
  }
  const dynamic = DYNAMIC_ROUTE_PATTERNS.find((item) => item.pattern.test(pathname));
  if (dynamic) {
    const match = pathname.match(dynamic.pattern);
    return dynamic.label(match || []);
  }
  const last = pathname.split('/').filter(Boolean).pop() || 'Раздел';
  return last.replace(/-/g, ' ');
}

export function getBreadcrumbs(pathname, role) {
  const modules = getVisibleModules(role);
  const currentModule = getCurrentModule(pathname, role);
  const crumbs = [];
  if (currentModule) {
    crumbs.push({ to: currentModule.to, label: currentModule.label });
    const child = (currentModule.children || []).find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
    if (child && child.to !== currentModule.to) {
      crumbs.push({ to: child.to, label: child.label });
    }
  }
  const resolved = resolveRouteLabel(pathname, role);
  if (!crumbs.length || crumbs[crumbs.length - 1]?.label !== resolved) {
    crumbs.push({ to: pathname, label: resolved });
  }
  return crumbs;
}
