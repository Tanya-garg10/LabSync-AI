// Local-mode shim replacing the Firebase client. The app no longer uses
// Firebase Auth or Firestore — all data lives in localStorage via localDb.

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`LocalDB Error [${operationType}] ${path ?? ''}:`, message);
  throw error instanceof Error ? error : new Error(message);
}
