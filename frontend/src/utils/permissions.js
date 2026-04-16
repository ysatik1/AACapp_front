export function hasRole(user, roles = []) {
  if (!roles || roles.length === 0) return true;
  return !!user && roles.includes(user.role);
}

export function canUserAccess(user, resource, action = 'view') {
  if (!user) return false;
  if (user.role === 'admin') return true;

  const type = resource?.type || resource?.resourceType || resource?.kind;

  if (type === 'audit') {
    if (action === 'view') {
      return resource?.customer?.id === user.id
        || resource?.auditor?.id === user.id
        || resource?.assigned_to_me === true;
    }
    if (['edit', 'manage', 'assign'].includes(action)) {
      return user.role === 'auditor' && (resource?.auditor?.id === user.id || resource?.assigned_to_me === true);
    }
  }

  if (type === 'issue' || type === 'corrective_action') {
    if (action === 'view') {
      return resource?.assignee?.id === user.id
        || resource?.creator?.id === user.id
        || resource?.audit?.customer?.id === user.id
        || resource?.audit?.auditor?.id === user.id;
    }
    if (['edit', 'manage'].includes(action)) {
      return user.role !== 'customer';
    }
  }

  if (type === 'management') {
    return user.role === 'admin' || (user.role === 'auditor' && action === 'view');
  }

  if (type === 'franchise') {
    return ['admin', 'auditor', 'customer'].includes(user.role);
  }

  return action === 'view';
}

export function filterByPermissions(items, user, action = 'view') {
  return (items || []).filter((item) => canUserAccess(user, item, action));
}
