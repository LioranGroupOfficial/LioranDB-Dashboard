import React from 'react';
import { requireApiSession } from '@/lib/api/session';
import { apiServerFetch } from '@/lib/api/server';
import AdminBillingClient, { AdminInvoiceItem, CustomerOption, CustomerLiveUsageSummary } from './AdminBillingClient';

export const metadata = { title: 'Billing & Invoices — Admin' };

export default async function AdminBillingPage() {
  await requireApiSession(['admin']);
  const [{ invoices = [] }, { usage = [] }] = await Promise.all([
    apiServerFetch<{ invoices?: Array<Record<string, any>> }>('/api/admin/billing/invoices'),
    apiServerFetch<{ usage?: CustomerLiveUsageSummary[] }>('/api/admin/billing/usage'),
  ]);
  const liveUsage = usage;
  const customers: Array<{ _id?: string; email: string; profile?: { fullName?: string } }> = liveUsage.map((u) => ({ _id: u.customerId, email: u.customerEmail, profile: { fullName: u.customerName } }));

  const formattedInvoices: AdminInvoiceItem[] = invoices.map((inv) => ({
    _id: String(inv._id || inv.id),
    invoiceNumber: inv.invoiceNumber,
    customerId: inv.customerId ? String(inv.customerId) : '',
    customerName: inv.customerName,
    customerEmail: inv.customerEmail,
    billingPeriod: {
      start: inv.billingPeriod?.start ? new Date(inv.billingPeriod.start).toISOString() : new Date().toISOString(),
      end: inv.billingPeriod?.end ? new Date(inv.billingPeriod.end).toISOString() : new Date().toISOString(),
    },
    issueDate: inv.issueDate ? new Date(inv.issueDate).toISOString() : new Date().toISOString(),
    dueDate: inv.dueDate ? new Date(inv.dueDate).toISOString() : new Date().toISOString(),
    subtotalPaise: inv.subtotalPaise || 0,
    discountPaise: inv.discountPaise || 0,
    taxPaise: inv.taxPaise || 0,
    totalPaise: inv.totalPaise || 0,
    status: inv.status,
    paidAt: inv.paidAt ? new Date(inv.paidAt).toISOString() : null,
    paymentTransactionReference: inv.paymentTransactionReference || null,
    lineItemsCount: (inv.lineItems || []).length,
    lineItems: (inv.lineItems || [] as Array<Record<string, any>>).map((li: Record<string, any>) => ({
      instanceName: li.instanceName,
      planName: li.planName,
      hourlyRatePaise: li.hourlyRatePaise,
      billableHours: li.billableHours,
      usageAmountPaise: li.usageAmountPaise,
      backupAmountPaise: li.backupAmountPaise,
      discountPaise: li.discountPaise,
      subtotalPaise: li.subtotalPaise,
      description: li.description,
    })),
    createdAt: inv.createdAt ? new Date(inv.createdAt).toISOString() : new Date().toISOString(),
  }));

  const formattedCustomers: CustomerOption[] = customers.map((c) => ({
    _id: String(c._id || ''),
    email: c.email,
    name: c.profile?.fullName || c.email.split('@')[0],
  }));

  return (
    <AdminBillingClient
      initialInvoices={formattedInvoices}
      initialLiveUsage={liveUsage}
      customers={formattedCustomers}
    />
  );
}
