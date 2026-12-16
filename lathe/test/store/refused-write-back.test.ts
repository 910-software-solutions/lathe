// A refused change undone in the same timestamp tick (LA-WBN-UC03-R03): the file written back to its last good text
// is read again and accepted, so the refusal lifts, however coarse the clock.
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { openStore, StoreError } from '../../src/index.ts';
import type { FileReader } from '../../src/platform/data/file-stamps.ts';
import { everyKind, writeData } from './fixture.ts';

// The real files, with every timestamp frozen at one tick, as on a kernel whose clock has not advanced between the
// writes: only size, inode and the content hash can tell the writes apart.
const TICK = 1_000_000_000_000_000_000n;
const frozen: FileReader = {
  stat: (file) => {
    const info = statSync(file, { bigint: true });
    return { size: info.size, mtimeNs: TICK, ctimeNs: TICK, ino: info.ino };
  },
  read: (file) => readFileSync(file),
  now: () => TICK,
};

describe('LA-WBN-UC03-R03-T04 a refused change undone within the same timestamp tick is read again and accepted', () => {
  it('reloads A, refuses B, and accepts A written back, all in one tick', async () => {
    const root = writeData(everyKind());
    const file = path.join(root, 'data', 'question.jsonl');
    const good = readFileSync(file, 'utf8');
    const store = await openStore(root, { files: frozen });
    try {
      // A: a valid edit.
      const a = good.replace('"title":"', '"title":"Edited: ');
      writeFileSync(file, a);
      expect(await store.reload()).toMatchObject({ tables: ['question'], full: false });
      // B: the same file broken (a line that is not JSON), refused.
      writeFileSync(file, `${a}{not json\n`);
      await expect(store.reload()).rejects.toBeInstanceOf(StoreError);
      // Refused again while it stays broken, without reading it as accepted.
      await expect(store.reload()).rejects.toBeInstanceOf(StoreError);
      // A written back in the same tick: read again and accepted.
      writeFileSync(file, a);
      const back = await store.reload();
      expect(back.files).toEqual([file]);
      expect(store.record('TL-LEND-Q01')?.row.title).toMatch(/^Edited: /);
      // And then nothing more to read.
      expect(await store.reload()).toMatchObject({ files: [], tables: [] });
    } finally {
      await store.close();
    }
  }, 120_000);
});
