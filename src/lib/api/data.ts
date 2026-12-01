import { cache } from 'react';
import { apiServerFetch } from './server';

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

export const getCustomerInstances = cache(async () => {
  const response = await apiServerFetch<{ instances?: ApiInstance[] }>('/api/instances');
  return response.instances || [];
});

export const getCustomerInvoices = cache(async () => {
  const response = await apiServerFetch<{ invoices?: Array<{ _id?: string; id?: string; totalPaise?: number; status?: string }> }>('/api/invoices');
  return response.invoices || [];
});

export const getCustomerEstimate = cache(async () => {
  const response = await apiServerFetch<{ estimate: Record<string, unknown> }>('/api/billing/estimate');
  return response.estimate;
});

export const getCustomerDashboardSummary = cache(async () => {
  const response = await apiServerFetch<{ success: boolean; summary: CustomerDashboardSummary }>('/api/customer/dashboard/summary');
  return response.summary;
});
