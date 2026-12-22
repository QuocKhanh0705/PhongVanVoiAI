import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../src/core', import.meta.url));

describe('src/core thuần', () => {
  it('không import React, Dexie hay dùng DOM', () => {
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.ts'))) {
      const src = readFileSync(join(dir, f), 'utf8');
      expect(src, f).not.toMatch(/from ['"](react|react-dom|react-router|dexie)/);
      expect(src, f).not.toMatch(/\b(document|window|localStorage|indexedDB)\./);
    }
  });
});
