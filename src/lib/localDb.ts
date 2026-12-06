// Local-first persistence layer — replaces Firestore with localStorage.
// Exposes document helpers with Firestore-like semantics plus a change
// event so the UI can re-render after mutations.

const PREFIX = 'labsync_db_';
const CHANGE_EVENT = 'labsync:db-changed';

// Minimal Timestamp-compatible value. Serialized as { $ts: millis } and
// revived on read so `createdAt?.toMillis()` keeps working after reloads.
export class LocalTimestamp {
  readonly millis: number;

  constructor(millis: number) {
    this.millis = millis;
  }

  static now(): LocalTimestamp {
    return new LocalTimestamp(Date.now());
  }

  get seconds(): number {
    return Math.floor(this.millis / 1000);
  }

  get nanoseconds(): number {
    return (this.millis % 1000) * 1_000_000;
  }

  toMillis(): number {
    return this.millis;
  }

  toDate(): Date {
    return new Date(this.millis);
  }

  toJSON(): { $ts: number } {
    return { $ts: this.millis };
  }
}

export interface IncrementSentinel {
  __labsyncIncrement: number;
}

export function serverTimestamp(): LocalTimestamp {
  return LocalTimestamp.now();
}

export function increment(amount: number): IncrementSentinel {
  return { __labsyncIncrement: amount };
}

export function isIncrementSentinel(value: unknown): value is IncrementSentinel {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as IncrementSentinel).__labsyncIncrement === 'number'
  );
}

function storageKey(collection: string): string {
  return `${PREFIX}${collection}`;
}

function revive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(revive);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.$ts === 'number') return new LocalTimestamp(obj.$ts);
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(obj)) out[k] = revive(obj[k]);
    return out;
  }
  return value;
}

function load<T>(collection: string): (T & { id: string })[] {
  try {
    const raw = localStorage.getItem(storageKey(collection));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (revive(parsed) as (T & { id: string })[]) : [];
  } catch {
    return [];
  }
}

function save<T>(collection: string, docs: (T & { id: string })[]): void {
  try {
    localStorage.setItem(storageKey(collection), JSON.stringify(docs));
  } catch (error) {
    console.error(`LocalDB: failed to persist collection "${collection}"`, error);
  }
  emitChange();
}

function emitChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    window.dispatchEvent(new Event('storage'));
  }
}

export function subscribeDb(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

export function newId(prefix = 'doc'): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function listDocs<T = Record<string, unknown>>(collection: string): (T & { id: string })[] {
  return load<T>(collection);
}

export function getDocById<T = Record<string, unknown>>(
  collection: string,
  id: string
): (T & { id: string }) | null {
  return load<T>(collection).find((d) => d.id === id) ?? null;
}

export function setDocById<T extends Record<string, unknown>>(
  collection: string,
  id: string,
  data: T
): void {
  const docs = load<Record<string, unknown>>(collection);
  const idx = docs.findIndex((d) => d.id === id);
  const next = { ...data, id };
  if (idx >= 0) docs[idx] = next;
  else docs.push(next);
  save(collection, docs);
}

export function addDocTo<T extends Record<string, unknown>>(collection: string, data: T): string {
  const id = newId(collection);
  setDocById(collection, id, data);
  return id;
}

export function updateDocById(
  collection: string,
  id: string,
  patch: Record<string, unknown>
): void {
  const docs = load<Record<string, unknown>>(collection);
  const idx = docs.findIndex((d) => d.id === id);
  if (idx < 0) return;
  const current = docs[idx];
  for (const [key, value] of Object.entries(patch)) {
    if (isIncrementSentinel(value)) {
      const base = typeof current[key] === 'number' ? (current[key] as number) : 0;
      current[key] = Number((base + value.__labsyncIncrement).toFixed(4));
    } else {
      current[key] = value;
    }
  }
  save(collection, docs);
}

export function deleteDocById(collection: string, id: string): void {
  const docs = load<Record<string, unknown>>(collection);
  save(
    collection,
    docs.filter((d) => d.id !== id)
  );
}

export function clearLocalDb(): void {
  if (typeof localStorage === 'undefined') return;
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PREFIX)) keys.push(key);
  }
  keys.forEach((key) => localStorage.removeItem(key));
  emitChange();
}
