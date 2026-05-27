export interface AiAuditEntry {
  id: number;
  ts: string;
  source: string;
  kind: 'input' | 'output' | 'error';
  input: unknown;
  output?: unknown;
  meta?: Record<string, unknown>;
}

const AI_LOG: AiAuditEntry[] = [];
const AI_AUDIT_URL = import.meta.env.VITE_AI_AUDIT_URL as string | undefined;

async function sendAuditEntry(entry: AiAuditEntry) {
  if (!AI_AUDIT_URL) return;

  try {
    await fetch(AI_AUDIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
  } catch (error) {
    console.warn('[AI_AUDIT] Failed to forward audit event', error);
  }
}

export function logAiEvent(entry: Omit<AiAuditEntry, 'id' | 'ts'>) {
  const record: AiAuditEntry = {
    id: AI_LOG.length + 1,
    ts: new Date().toISOString(),
    ...entry,
  };

  AI_LOG.push(record);
  console.log('[AI_AUDIT]', record);
  void sendAuditEntry(record);
  return record;
}

export function getAiAuditLog() {
  return AI_LOG;
}