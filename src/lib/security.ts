import crypto from 'node:crypto';

export function normalizePhone(value: string) {
  return String(value || '').replace(/[^0-9]/g, '');
}

export function normalizeDriverCode(value: string) {
  const raw = String(value || '').replace(/\D/g, '');
  return raw.padStart(4, '0');
}

export function createSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function sha256(value: string) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function requestId() {
  return crypto.randomUUID();
}

export function stableRevision(rows: unknown[]) {
  return crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 24);
}
