import { workspaceApi } from '../api';
import { createResourceStore } from './createResourceStore';

export const dashboardStore = createResourceStore({
  key: 'workspace-dashboard',
  loader: async () => {
    const res = await workspaceApi.dashboard();
    return res?.data || {};
  },
  ttl: 20000,
});

export const myWorkStore = createResourceStore({
  key: 'workspace-my-work',
  loader: async () => {
    const res = await workspaceApi.myWork();
    return res?.data || {};
  },
  ttl: 20000,
});

export const franchiseWorkspaceStore = createResourceStore({
  key: 'workspace-franchise',
  loader: async () => {
    const res = await workspaceApi.franchise();
    return res?.data || {};
  },
  ttl: 20000,
});

export const managementWorkspaceStore = createResourceStore({
  key: 'workspace-management',
  loader: async () => {
    const res = await workspaceApi.management();
    return res?.data || {};
  },
  ttl: 20000,
});

export const franchisePartnerStore = createResourceStore({
  key: 'workspace-franchise-partner',
  loader: async ({ companyId }) => {
    const res = await workspaceApi.franchisePartner(companyId);
    return res?.data || {};
  },
  ttl: 15000,
});
