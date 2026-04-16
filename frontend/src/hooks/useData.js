import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  companiesApi,
  correctiveActionsApi,
  franchiseProfilesApi,
  getApiErrorMessage,
  issuesApi,
  requestsApi,
  templatesApi,
  usersApi,
} from '../api';
import { auditsStore, resetAuditFilters, setAuditFilters } from '../store/auditsStore';
import {
  dashboardStore,
  franchisePartnerStore,
  franchiseWorkspaceStore,
  managementWorkspaceStore,
  myWorkStore,
} from '../store/workspaceStore';

const CACHE_TTL = 30000;
const cache = new Map();

async function cachedLoad(key, loader, force = false) {
  const cached = cache.get(key);
  if (!force && cached && Date.now() - cached.time < CACHE_TTL) {
    return cached.data;
  }
  const data = await loader();
  cache.set(key, { data, time: Date.now() });
  return data;
}

function useCachedResource(key, loader) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError('');
    
    // BUGFIX: Добавлена проверка на unmounted состояние
    let mounted = true;
    
    try {
      const result = await cachedLoad(key, loader, force);
      if (!mounted) return; // Предотвращаем setState на размонтированном компоненте
      setData(Array.isArray(result) ? result : (result || []));
    } catch (e) {
      if (!mounted) return; // Предотвращаем setState на размонтированном компоненте
      setError(getApiErrorMessage(e));
      setData([]);
      console.error(`Failed to load resource ${key}:`, e);
    } finally {
      if (mounted) {
        setLoading(false);
      }
    }

    return () => {
      mounted = false;
    };
  }, [key, loader]);

  useEffect(() => {
    const cleanup = load();
    // BUGFIX: Возвращаем cleanup функцию
    return () => {
      if (typeof cleanup === 'function') {
        cleanup();
      }
    };
  }, [load]);

  return useMemo(() => ({ 
    data, 
    loading, 
    error, 
    reload: () => load(true) 
  }), [data, loading, error, load]);
}

function useExternalStoreResource(store, params) {
  const snapshot = store.useStore((value) => value);
  const paramsKey = JSON.stringify(params || {});

  useEffect(() => {
    // BUGFIX: Добавлена проверка на unmounted состояние
    let mounted = true;
    
    store.load(params)
      .catch((err) => {
        if (!mounted) return;
        console.error('Failed to load external store:', err);
      });

    return () => {
      mounted = false;
    };
  }, [store, paramsKey]);

  return useMemo(() => ({
    data: snapshot.data,
    loading: !!snapshot.loading,
    error: snapshot.error || '',
    reload: () => store.load(params, { force: true }),
  }), [snapshot.data, snapshot.loading, snapshot.error, store, paramsKey, params]);
}

export function useDashboard() {
  return useExternalStoreResource(dashboardStore);
}

export function useMyWork() {
  return useExternalStoreResource(myWorkStore);
}

export function useAudits(filters) {
  const storeState = auditsStore.useStore((value) => value);
  const effectiveFilters = useMemo(() => ({ 
    ...(storeState.filters || {}), 
    ...(filters || {}) 
  }), [storeState.filters, filters]);
  
  const resource = useExternalStoreResource(auditsStore, effectiveFilters);
  
  // BUGFIX: Используем useCallback для стабилизации функций
  const setFiltersStable = useCallback((newFilters) => {
    setAuditFilters(newFilters);
  }, []);

  const resetFiltersStable = useCallback(() => {
    resetAuditFilters();
  }, []);

  return {
    ...resource,
    filters: effectiveFilters,
    setFilters: setFiltersStable,
    resetFilters: resetFiltersStable,
  };
}

export function usePartners() {
  return useExternalStoreResource(franchiseWorkspaceStore);
}

export function useFranchisePartner(companyId) {
  return useExternalStoreResource(franchisePartnerStore, { companyId });
}

export function useManagementWorkspace() {
  return useExternalStoreResource(managementWorkspaceStore);
}

export function useIssues() {
  return useCachedResource('issues', async () => {
    const res = await issuesApi.list();
    return res?.data || [];
  });
}

export function useRequests() {
  return useCachedResource('requests', async () => {
    const res = await requestsApi.list();
    return res?.data || [];
  });
}

export function useCompanies() {
  return useCachedResource('companies', async () => {
    const res = await companiesApi.list();
    return res?.data || [];
  });
}

export function useTemplates() {
  return useCachedResource('templates', async () => {
    const res = await templatesApi.list();
    return res?.data || [];
  });
}

export function useFranchiseProfiles() {
  return useCachedResource('franchiseProfiles', async () => {
    const res = await franchiseProfilesApi.list();
    return res?.data || [];
  });
}

export function useUsers() {
  return useCachedResource('users', async () => {
    const res = await usersApi.list();
    return res?.data || [];
  });
}

export function useCorrectiveActions() {
  return useCachedResource('correctiveActions', async () => {
    const res = await correctiveActionsApi.list();
    return res?.data || [];
  });
}

export function invalidateCachedResource(prefix) {
  Array.from(cache.keys()).forEach((key) => {
    if (!prefix || key.startsWith(prefix)) cache.delete(key);
  });
}
