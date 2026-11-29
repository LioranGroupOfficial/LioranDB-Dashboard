import { EncryptJWT, jwtDecrypt, type JWTPayload } from 'jose';
import { generateSecureToken } from '@/lib/crypto';

const HANDOFF_SECRET_ENV = 'LIORANDB_STUDIO_HANDOFF_SECRET';
const HANDOFF_ISSUER = 'https://app.liorandb.com';
const HANDOFF_AUDIENCE = 'https://studio.liorandb.com';
const HANDOFF_TYP = 'liorandb-studio-handoff+jwe';
const HANDOFF_TTL_SECONDS = 60;

export interface StudioHandoffPayload extends JWTPayload {
  version: 1;
  purpose: 'studio-handoff';
  iss: typeof HANDOFF_ISSUER;
  aud: typeof HANDOFF_AUDIENCE;
  customerId: string;
  instanceId: string;
  databaseName: string;
  connectionUri: string;
  jti: string;
  iat: number;
  nbf: number;
  exp: number;
}

function getHandoffSecret(): Uint8Array {
  const encoded = process.env[HANDOFF_SECRET_ENV]?.trim();
  if (!encoded || encoded.length !== 43 || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    throw new Error('Studio handoff encryption is not configured.');
  }

  const secret = Buffer.from(encoded, 'base64url');
  if (secret.length !== 32 || secret.toString('base64url') !== encoded) {
    throw new Error('Studio handoff encryption is not configured.');
  }
  return secret;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 16_384;
}

function validatePayload(payload: Record<string, unknown>): StudioHandoffPayload {
  const { version, purpose, iss, aud, customerId, instanceId, databaseName, connectionUri, jti, iat, nbf, exp } = payload;
  if (
    version !== 1 ||
    purpose !== 'studio-handoff' ||
    iss !== HANDOFF_ISSUER ||
    aud !== HANDOFF_AUDIENCE ||
    !isNonEmptyString(customerId) ||
    !isNonEmptyString(instanceId) ||
    !isNonEmptyString(databaseName) ||
    !isNonEmptyString(connectionUri) ||
    !isNonEmptyString(jti) ||
    !/^[A-Za-z0-9_-]{22,}$/.test(jti) ||
    typeof iat !== 'number' ||
    typeof nbf !== 'number' ||
    typeof exp !== 'number' ||
    !Number.isSafeInteger(iat) ||
    !Number.isSafeInteger(nbf) ||
    !Number.isSafeInteger(exp) ||
    exp <= iat ||
    nbf > iat
  ) {
    throw new Error('Invalid Studio handoff.');
  }

  return payload as unknown as StudioHandoffPayload;
}

export async function encryptStudioHandoff(input: {
  customerId: string;
  instanceId: string;
  databaseName: string;
  connectionUri: string;
}): Promise<{ token: string; payload: StudioHandoffPayload; expiresAt: Date }> {
  const now = Math.floor(Date.now() / 1000);
  const payload: StudioHandoffPayload = {
    version: 1,
    purpose: 'studio-handoff',
    iss: HANDOFF_ISSUER,
    aud: HANDOFF_AUDIENCE,
    customerId: input.customerId,
    instanceId: input.instanceId,
    databaseName: input.databaseName,
    connectionUri: input.connectionUri,
    jti: generateSecureToken(16),
    iat: now,
    nbf: now,
    exp: now + HANDOFF_TTL_SECONDS,
  };

  const token = await new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', typ: HANDOFF_TYP })
    .encrypt(getHandoffSecret());

  return { token, payload, expiresAt: new Date(payload.exp * 1000) };
}

export async function decryptStudioHandoff(token: string): Promise<StudioHandoffPayload> {
  if (!token || token.length > 32_768 || token.split('.').length !== 5) {
    throw new Error('Invalid Studio handoff.');
  }

  const { payload, protectedHeader } = await jwtDecrypt<Record<string, unknown>>(
    token,
    getHandoffSecret(),
    {
      keyManagementAlgorithms: ['dir'],
      contentEncryptionAlgorithms: ['A256GCM'],
      issuer: HANDOFF_ISSUER,
      audience: HANDOFF_AUDIENCE,
      typ: HANDOFF_TYP,
      requiredClaims: ['iss', 'aud', 'exp', 'iat', 'nbf', 'jti'],
      maxTokenAge: `${HANDOFF_TTL_SECONDS}s`,
    },
  );

  if (protectedHeader.alg !== 'dir' || protectedHeader.enc !== 'A256GCM' || protectedHeader.typ !== HANDOFF_TYP) {
    throw new Error('Invalid Studio handoff.');
  }
  return validatePayload(payload);
}
