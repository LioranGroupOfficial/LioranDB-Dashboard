import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase, HostingNode, ManagedDatabase, StudioHandoff } from '@/lib/db';
import { decrypt, sha256 } from '@/lib/crypto';
import { buildStudioConnectionUri } from '@/lib/liorandb-admin/uri';
import { getOwnedSharedTenant } from '@/lib/services/shared-hosting.service';
import { getSharedTenantLogicalDatabaseName } from '@/lib/liorandb-admin/shared-hosting';
import { decryptStudioHandoff, type StudioHandoffPayload } from '@/lib/server/studio-handoff';

const STUDIO_ORIGIN = 'https://studio.liorandb.com';
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};

function corsHeaders(request: NextRequest): HeadersInit {
  const origin = request.headers.get('origin');
  return {
    ...(origin === STUDIO_ORIGIN ? { 'Access-Control-Allow-Origin': STUDIO_ORIGIN } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
    ...SECURITY_HEADERS,
  };
}

export async function OPTIONS(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== STUDIO_ORIGIN) return new NextResponse(null, { status: 403 });
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: NextRequest) {
  const headers = corsHeaders(request);
  const origin = request.headers.get('origin');
  if (origin && origin !== STUDIO_ORIGIN) {
    return NextResponse.json({ error: 'Origin not allowed.' }, { status: 403, headers });
  }

  try {
    const body = await request.json().catch(() => null) as { token?: unknown; handoff?: unknown } | null;
    const suppliedHandoff = typeof body?.handoff === 'string'
      ? body.handoff
      : typeof body?.token === 'string'
        ? body.token
        : '';
    const isLegacyToken = /^[a-f0-9]{64}$/i.test(suppliedHandoff);
    let payload: StudioHandoffPayload | null = null;
    let tokenHash = '';
    if (isLegacyToken) {
      tokenHash = sha256(suppliedHandoff);
    } else {
      payload = await decryptStudioHandoff(suppliedHandoff);
      tokenHash = sha256(payload.jti);
    }
    if (!tokenHash) {
      return NextResponse.json({ error: 'Invalid or expired Studio handoff.' }, { status: 401, headers });
    }

    await connectToDatabase();
    const now = new Date();
    // updateOne is a single conditional storage mutation. Only the request
    // that changes usedAt from absent to present may redeem the ticket.
    const redemption = await StudioHandoff.updateOne(
      { tokenHash, usedAt: { $exists: false }, expiresAt: { $gt: now } },
      { $set: { usedAt: now } },
    );
    if (redemption.matchedCount !== 1) {
      return NextResponse.json({ error: 'Invalid or expired Studio handoff.' }, { status: 401, headers });
    }
    const handoff = await StudioHandoff.findOne({ tokenHash }).lean();
    if (!handoff || (payload && (
      payload.customerId !== handoff.customerId.toString() ||
      payload.instanceId !== handoff.instanceId.toString() ||
      payload.exp !== Math.floor(new Date(handoff.expiresAt).getTime() / 1000)
    ))) {
      return NextResponse.json({ error: 'Invalid or expired Studio handoff.' }, { status: 401, headers });
    }

    const instance = await ManagedDatabase.findOne({
      _id: handoff.instanceId,
      customerId: handoff.customerId,
      status: { $in: ['ACTIVE', 'RUNNING'] },
    }).lean();
    if (!instance?.encryptedConnectionUri) {
      return NextResponse.json({ error: 'The database connection is no longer available.' }, { status: 409, headers });
    }

    let connectionDatabaseName = instance.databaseName?.trim();
    let ownedTenant: Awaited<ReturnType<typeof getOwnedSharedTenant>> | undefined;
    if (instance.planId === 'free' || instance.type === 'shared') {
      const sharedTenantId = instance.sharedTenantId || instance.providerDeploymentId;
      if (!sharedTenantId) {
        return NextResponse.json({ error: 'The shared tenant connection is no longer available.' }, { status: 409, headers });
      }
      ownedTenant = await getOwnedSharedTenant(instance.customerId.toString(), sharedTenantId, false);
      if (!['ACTIVE', 'QUOTA_EXCEEDED'].includes(ownedTenant.tenant.status)) {
        return NextResponse.json({ error: 'The shared allocation is not active.' }, { status: 409, headers });
      }
      connectionDatabaseName = getSharedTenantLogicalDatabaseName(
        ownedTenant.tenant,
        ownedTenant.database?.databaseName || instance.name,
      );
    }
    if (!connectionDatabaseName) {
      return NextResponse.json({ error: 'The database connection is no longer available.' }, { status: 409, headers });
    }

    const hostingNode = instance.hostingNodeId
      ? await HostingNode.findById(instance.hostingNodeId).lean()
      : null;
    const allocatedUri = decrypt(instance.encryptedConnectionUri);
    const connectionUri = buildStudioConnectionUri({
      allocatedUri,
      databaseName: connectionDatabaseName,
      grpcHost: instance.grpcUrl || hostingNode?.grpcUrl || '',
      grpcPort: instance.grpcPort || hostingNode?.grpcPort || 0,
      grpcTls: hostingNode?.protocol === 'https' ? true : hostingNode?.protocol === 'http' ? false : undefined,
    });

    // The encrypted payload is authenticated, but the allocation and its
    // credentials may have changed since issuance. Refuse a stale ticket
    // rather than returning a URI different from the one Studio received.
    if (payload && (
      payload.databaseName !== connectionDatabaseName ||
      payload.connectionUri !== connectionUri
    )) {
      return NextResponse.json({ error: 'The database connection has changed. Please reopen Studio.' }, { status: 409, headers });
    }

    return NextResponse.json(
      { connectionUri, databaseName: connectionDatabaseName, instanceId: instance._id.toString() },
      { headers: { ...headers, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } },
    );
  } catch {
    return NextResponse.json({ error: 'Invalid or expired Studio handoff.' }, { status: 401, headers });
  }
}
