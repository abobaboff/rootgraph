import { MemoryStorage } from './memory';
import type { Course, Bundle, Student, Resource, Swap } from './types';
import { DatabaseSync } from 'node:sqlite';

export class SqliteStorage extends MemoryStorage {
  private db: any;
  constructor(file: string) {
    super();
    this.db = new DatabaseSync(file);
    this.db.exec('CREATE TABLE IF NOT EXISTS rootgraph_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
    const row = this.db.prepare('SELECT payload FROM rootgraph_state WHERE id=1').get() as {payload:string}|undefined;
    if (row) this.restore(JSON.parse(row.payload)); else this.persist();
  }
  private snapshot() { return { mastery: this.mastery, resources: this.resources, swaps: this.swaps }; }
  private persist() { this.db.prepare('INSERT OR REPLACE INTO rootgraph_state(id,payload) VALUES(1,?)').run(JSON.stringify(this.snapshot())); }
  private restore(s: any) { if (s?.mastery) this.mastery=s.mastery; if (s?.resources) this.resources=s.resources; if (s?.swaps) this.swaps=s.swaps; }
  override upsertMastery(s:string,c:string,p:number){ super.upsertMastery(s,c,p); this.persist(); }
  override transitionResource(id:string,s:string,a:'borrow'|'return'){ const r=super.transitionResource(id,s,a); this.persist(); return r; }
  override createSwap(i:any){ const x=super.createSwap(i); this.persist(); return x; }
  override verifySwap(id:string,s:string,p:boolean){ const x=super.verifySwap(id,s,p); this.persist(); return x; }
  close(){ this.db.close(); }
}
