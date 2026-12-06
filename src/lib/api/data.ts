import { apiFetch } from './client';

export interface ApiInstance {
  _id?: string;
  id?: string;
  name: string;
  status: string;
  type?: string;
  planId?: string;
  planName?: string;
  hourlyRatePaise?: number;
  host?: string;
  port?: number;
  grpcUrl?: string;
  grpcPort?: number;
  databaseName?: string;
  username?: string;
  backupEnabled?: boolean;
  createdAt?: string;
  region?: string;
  serverHealth?: string;
  billingStartedAt?: string;
  provisionedAt?: string;
  couponCode?: string;
  couponDiscountPercentage?: number;
  sharedTenantId?: string;
  providerDeploymentId?: string;
  hostingNodeId?: string;
  databaseUsers?: Array<{ username: string; role?: string; status?: string; createdAt?: string; password?: string }>;
  connectionUri?: string | null;
  connectionReady?: boolean;
}

export interface CustomerDashboardSummary {
  instanceCounts: {
    total: number;
    active: number;
    backups: number;
  };
  outstandingInvoices: {
    count: number;
    totalPaise: number;
  };
  billingEstimate: {
    totalEstimatedPaise?: number;
  };
  recentInstances: ApiInstance[];
}

export const getCustomerInstances = async () => {
  const response = await apiFetch<{ instances?: ApiInstance[] }>('/api/instances', { cache: 'no-store' });
  return response.instances || [];
};

export const getCustomerInvoices = async () => {
  const response = await apiFetch<{ invoices?: Array<{ _id?: string; id?: string; totalPaise?: number; status?: string }> }>('/api/invoices', { cache: 'no-store' });
  return response.invoices || [];
};

export const getCustomerEstimate = async () => {
  const response = await apiFetch<{ estimate: Record<string, unknown> }>('/api/billing/estimate', { cache: 'no-store' });
  return response.estimate;
};

export const getCustomerDashboardSummary = async () => {
  const response = await apiFetch<{ success: boolean; summary: CustomerDashboardSummary }>('/api/customer/dashboard/summary', { cache: 'no-store' });
  return response.summary;
};
