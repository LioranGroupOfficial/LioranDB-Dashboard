import { NextRequest, NextResponse } from 'next/server';
import { requireAccountVerifiedUserAPI } from '@/lib/auth/guards';
import { connectToDatabase, HostingNode, ManagedDatabase, StudioHandoff } from '@/lib/db';
import { decrypt, sha256 } from '@/lib/crypto';
import { createApiError } from '@/lib/errors';
import { buildStudioConnectionUri } from '@/lib/liorandb-admin/uri';
import { getOwnedSharedTenant } from '@/lib/services/shared-hosting.service';
import { encryptStudioHandoff } from '@/lib/server/studio-handoff';
import { getSharedTenantLogicalDatabaseName } from '@/lib/liorandb-admin/shared-hosting';

const STUDIO_URL = 'https://studio.liorandb.com/';
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};

function secureApiError(error: unknown): Response {
  const response = createApiError(error);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) response.headers.set(name, value);
  return response;
}

function json(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) headers.set(name, value);
  return NextResponse.json(body, { ...init, headers });
}

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireAccountVerifiedUserAPI();
    const { id } = await params;
    await connectToDatabase();

    const instance = await ManagedDatabase.findOne({
      _id: id,
      $or: [{ customerId: user.userId }, { userId: user.userId }],
    }).lean();

    if (!instance) return json({ error: 'Database instance not found.' }, { status: 404 });
    if (!['ACTIVE', 'RUNNING'].includes(instance.status)) {
      return json({ error: 'Studio is available only for an active database.' }, { status: 409 });
    }
    if (!instance.encryptedConnectionUri) {
      return json({ error: 'The database connection is not ready.' }, { status: 409 });
    }

    let ownedTenant: Awaited<ReturnType<typeof getOwnedSharedTenant>> | undefined;
    if (instance.planId === 'free' || instance.type === 'shared') {
      const sharedTenantId = instance.sharedTenantId || instance.providerDeploymentId;
      if (!sharedTenantId) {
        return json({ error: 'The shared tenant connection is not ready.' }, { status: 409 });
      }
      ownedTenant = await getOwnedSharedTenant(user.userId, sharedTenantId, false);
      if (!['ACTIVE', 'QUOTA_EXCEEDED'].includes(ownedTenant.tenant.status)) {
        return json({ error: 'Studio is available only for an active shared allocation.' }, { status: 409 });
      }
    }

    const databaseName = ownedTenant
      ? getSharedTenantLogicalDatabaseName(
          ownedTenant.tenant,
          ownedTenant.database?.databaseName || instance.name,
        )
      : instance.databaseName?.trim();
    if (!databaseName) {
      return json({ error: 'The database connection is not ready.' }, { status: 409 });
    }

    const hostingNode = instance.hostingNodeId
      ? await HostingNode.findById(instance.hostingNodeId).lean()
      : null;
    const allocatedUri = decrypt(instance.encryptedConnectionUri);
    const connectionUri = buildStudioConnectionUri({
      allocatedUri,
      databaseName,
      grpcHost: instance.grpcUrl || hostingNode?.grpcUrl || '',
      grpcPort: instance.grpcPort || hostingNode?.grpcPort || 0,
      grpcTls: hostingNode?.protocol === 'https' ? true : hostingNode?.protocol === 'http' ? false : undefined,
    });
    const handoff = await encryptStudioHandoff({
      customerId: instance.customerId.toString(),
      instanceId: instance._id.toString(),
      databaseName,
      connectionUri,
    });

    await StudioHandoff.create({
      customerId: instance.customerId,
      instanceId: instance._id,
      // tokenHash remains the rollout-compatible field; new records contain
      // SHA-256(jti), never the plaintext JWE or connection URI.
      tokenHash: sha256(handoff.payload.jti),
      expiresAt: handoff.expiresAt,
      createdAt: new Date(),
    });

    const studioUrl = new URL(STUDIO_URL);
    studioUrl.searchParams.set('handoff', handoff.token);

    return json({ url: studioUrl.toString(), expiresAt: handoff.expiresAt.toISOString() });
  } catch (error: unknown) {
    return secureApiError(error);
  }
}
