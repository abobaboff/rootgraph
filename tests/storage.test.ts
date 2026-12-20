import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { SqliteStorage } from '../src/lib/storage/sqlite';

test('sqlite storage persists mastery and rejects duplicate borrow', () => {
  const file=path.join(os.tmpdir(), `rootgraph-${Date.now()}.db`);
  const a=new SqliteStorage(file); const course=a.listCourses()[0];
  a.upsertMastery('student-0','calc-0',0.91);
  const r=a.listResources(course.id).find(x=>x.ownerId!=='student-0')!;
  a.transitionResource(r.id,'student-0','borrow');
  assert.throws(()=>a.transitionResource(r.id,'student-1','borrow'), /already requested/i);
  a.close();
  const b=new SqliteStorage(file);
  assert.equal(b.getMasteryMapForCourse(course.id,'student-0')['calc-0'],0.91);
  b.close(); fs.unlinkSync(file);
});
