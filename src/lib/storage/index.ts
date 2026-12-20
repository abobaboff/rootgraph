import path from 'node:path';
import { MemoryStorage } from './memory';
import { SqliteStorage } from './sqlite';
import type { StorageAdapter } from './types';
function createStorage(): StorageAdapter {
  if (process.env.ROOTGRAPH_STORAGE === 'memory' || process.env.VERCEL === '1') return new MemoryStorage();
  try { return new SqliteStorage(path.join(process.cwd(), 'data', 'rootgraph.db')); }
  catch { return new MemoryStorage(); }
}
export const storage = createStorage();
