export const SMART_VIEWS = {
  attention_needed: {
    key: 'attention_needed',
    label: 'Требуют внимания',
    description: 'Аудиты с незаполненными обязательными полями, фото или открытыми замечаниями.',
  },
  my_active: {
    key: 'my_active',
    label: 'Мои активные',
    description: 'Аудиты, где я назначен аудитором и работа ещё не завершена.',
  },
  upcoming: {
    key: 'upcoming',
    label: 'Предстоящие 7 дней',
    description: 'Запланированные в ближайшую неделю проверки.',
  },
  completed_recent: {
    key: 'completed_recent',
    label: 'Недавно завершённые',
    description: 'Закрытые аудиты за последние 30 дней.',
  },
};

function hasAttention(audit) {
  const validation = audit?.validation || {};
  return ((validation.missing_required || []).length > 0)
    || ((validation.missing_required_photos || []).length > 0)
    || Number(validation.open_issues_count || 0) > 0;
}

function withinDays(value, days) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const diff = (date.getTime() - Date.now()) / 86400000;
  return diff >= 0 && diff <= days;
}

function withinLastDays(value, days) {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const diff = (Date.now() - date.getTime()) / 86400000;
  return diff >= 0 && diff <= days;
}

export function matchSmartView(audit, viewKey, user) {
  if (!viewKey || viewKey === 'all') return true;
  if (viewKey === 'attention_needed') return hasAttention(audit);
  if (viewKey === 'my_active') {
    return ['in_progress', 'not_started', 'ready'].includes(audit?.status)
      && String(audit?.auditor?.id || '') === String(user?.id || '');
  }
  if (viewKey === 'upcoming') return withinDays(audit?.scheduled_date, 7);
  if (viewKey === 'completed_recent') return audit?.status === 'completed' && withinLastDays(audit?.updated_at || audit?.scheduled_date, 30);
  return true;
}

export function getAttentionSignals(audit) {
  const validation = audit?.validation || {};
  const chips = [];
  if ((validation.missing_required || []).length > 0) chips.push(`${validation.missing_required.length} незаполн.`);
  if ((validation.missing_required_photos || []).length > 0) chips.push(`${validation.missing_required_photos.length} без фото`);
  if (Number(validation.open_issues_count || 0) > 0) chips.push(`${validation.open_issues_count} замеч.`);
  return chips;
}
