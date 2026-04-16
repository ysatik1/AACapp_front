export const DATE_FORMATS = {
  short: { day: '2-digit', month: '2-digit', year: 'numeric' },
  medium: { day: '2-digit', month: 'short', year: 'numeric' },
  datetime: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' },
  weekday: { weekday: 'short', day: '2-digit', month: 'short' },
};

export function formatDate(value, format = 'short') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('ru-RU', DATE_FORMATS[format] || DATE_FORMATS.short).format(date);
}

export function formatRelativeDueDate(value) {
  if (!value) return 'Без срока';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Без срока';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === -1) return 'Вчера';
  if (diff < 0) return `Просрочено на ${Math.abs(diff)} дн.`;
  return `Через ${diff} дн.`;
}

const STATUS_LABELS = {
  audit: {
    not_started: 'Не начат',
    in_progress: 'В работе',
    ready: 'Готов к завершению',
    completed: 'Завершён',
    cancelled: 'Отменён',
  },
  issue: {
    open: 'Открыто',
    in_progress: 'В работе',
    resolved: 'Решено',
    closed: 'Закрыто',
  },
  request: {
    draft: 'Черновик',
    submitted: 'Отправлена',
    in_review: 'На рассмотрении',
    awaiting_customer: 'Ожидает клиента',
    approved: 'Одобрена',
    rejected: 'Отклонена',
    converted: 'Преобразована в аудит',
    converted_to_audit: 'Преобразована в аудит',
    closed: 'Закрыта',
  },
};

const STATUS_VARIANTS = {
  not_started: 'neutral',
  draft: 'neutral',
  cancelled: 'neutral',
  closed: 'neutral',
  in_progress: 'info',
  submitted: 'info',
  approved: 'success',
  ready: 'warning',
  awaiting_customer: 'warning',
  in_review: 'warning',
  completed: 'success',
  resolved: 'success',
  rejected: 'danger',
  open: 'danger',
};

export function formatStatus(status, type = 'audit') {
  return STATUS_LABELS[type]?.[status] || status || '—';
}

export function getStatusVariant(status) {
  return STATUS_VARIANTS[status] || 'neutral';
}

export function getFullName(entity, fallback = '—') {
  if (!entity) return fallback;
  return entity.full_name || entity.name || entity.title || fallback;
}

export function isOverdue(value) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  return date.getTime() < Date.now();
}
