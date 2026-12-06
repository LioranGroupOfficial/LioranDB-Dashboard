import { ApiError, ApiNetworkError } from '@/lib/api/client';
import {
  hostingDiagnosticFailureMessage,
  hostingDiagnosticIsHealthy,
  parseHostingDiagnosticResponse,
} from '@/lib/hosting-diagnostic';

const healthyPayload = {
  success: true,
  status: { status: 'HEALTHY', instanceId: 'cx02', state: 'READY', uptimeSeconds: 42, databaseCount: 3 },
};

describe('hosting diagnostic response handling', () => {
  it('accepts a successful 2xx payload and consumes the nested status metrics', () => {
    const data = parseHostingDiagnosticResponse(healthyPayload);

    expect(hostingDiagnosticIsHealthy(data)).toBe(true);
    expect(data.status.instanceId).toBe('cx02');
    expect(data.status.state).toBe('READY');
    expect(data.status.databaseCount).toBe(3);
  });

  it('keeps an unhealthy diagnostic response renderable instead of calling it a transport failure', () => {
    const data = parseHostingDiagnosticResponse({
      ...healthyPayload,
      status: { ...healthyPayload.status, status: 'DEGRADED', state: 'MAINTENANCE' },
    });

    expect(hostingDiagnosticIsHealthy(data)).toBe(false);
    expect(hostingDiagnosticFailureMessage(data)).toContain('DEGRADED');
  });

  it('preserves unauthorized responses as typed authentication errors', () => {
    const error = new ApiError(401, { code: 'AUTH_REQUIRED' });
    expect(error.status).toBe(401);
    expect(error.kind).toBe('session-expired');
  });

  it('preserves timeout failures as timeout network errors', () => {
    const error = new ApiNetworkError('timeout');
    expect(error.category).toBe('timeout');
    expect(error.message).toContain('timed out');
  });

  it('preserves network failures as network errors', () => {
    const error = new ApiNetworkError('network');
    expect(error.category).toBe('network');
    expect(error.message).toContain('Unable to reach');
  });
});
