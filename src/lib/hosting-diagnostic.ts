import { z } from 'zod';

export const hostingDiagnosticStatusSchema = z.object({
  status: z.string().min(1),
  instanceId: z.string().min(1),
  state: z.string().min(1),
  version: z.string().optional(),
  uptimeSeconds: z.number().finite().nonnegative().optional(),
  databaseCount: z.number().finite().nonnegative().optional(),
  collectionCount: z.number().finite().nonnegative().optional(),
  documentCount: z.number().finite().nonnegative().optional(),
  storageBytes: z.number().finite().nonnegative().optional(),
  memoryBytesUsed: z.number().finite().nonnegative().optional(),
}).passthrough();

export const hostingDiagnosticResponseSchema = z.object({
  success: z.literal(true),
  status: hostingDiagnosticStatusSchema,
  latencyMs: z.number().finite().nonnegative().optional(),
  endpoint: z.string().optional(),
}).passthrough();

export type HostingDiagnosticResponse = z.infer<typeof hostingDiagnosticResponseSchema>;

export function parseHostingDiagnosticResponse(payload: unknown): HostingDiagnosticResponse {
  return hostingDiagnosticResponseSchema.parse(payload);
}

export function hostingDiagnosticIsHealthy(data: HostingDiagnosticResponse): boolean {
  return data.status.status.toUpperCase() === 'HEALTHY';
}

export function hostingDiagnosticFailureMessage(data: HostingDiagnosticResponse): string {
  return `Control plane reported ${data.status.status} (state: ${data.status.state}).`;
}
