import test from 'node:test';
import assert from 'node:assert/strict';
import { TokenSaverCache } from './cache.ts';

test('cache stores, hits, expires, and evicts LRU entries', async () => {
  const cache = new TokenSaverCache(2);
  let clock = 1000;
  let fetchCount = 0;

  const first = await cache.getOrFetch('k1', 5000, async () => {
    fetchCount += 1;
    return { ok: 1 };
  }, () => clock);
  assert.equal(first.cached, false);
  assert.equal(fetchCount, 1);

  const second = await cache.getOrFetch('k1', 5000, async () => {
    fetchCount += 1;
    return { ok: 99 };
  }, () => clock);
  assert.equal(second.cached, true);
  assert.deepEqual(second.data, { ok: 1 });
  assert.equal(fetchCount, 1);

  // Add k2 and k3 -> k1 was accessed at clock 1000? Wait: k1 was refreshed, then k2 added, then k3 evicts k1
  await cache.getOrFetch('k2', 5000, async () => ({ ok: 2 }), () => clock);
  await cache.getOrFetch('k3', 5000, async () => ({ ok: 3 }), () => clock);
  assert.equal(cache.get('k1', clock), undefined);
  assert.deepEqual(cache.get('k2', clock), { ok: 2 });

  // Expiry check
  clock += 6000;
  assert.equal(cache.get('k2', clock), undefined);
  assert.equal(cache.getStats().dataApiTokensUsed, 0);
});

test('cache deduplicates concurrent in-flight requests', async () => {
  const cache = new TokenSaverCache(10);
  let calls = 0;
  const fetcher = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 20));
    return 'shared-result';
  };

  const [a, b, c] = await Promise.all([
    cache.getOrFetch('same', 10000, fetcher),
    cache.getOrFetch('same', 10000, fetcher),
    cache.getOrFetch('same', 10000, fetcher),
  ]);

  assert.equal(calls, 1);
  assert.equal(a.data, 'shared-result');
  assert.equal(b.data, 'shared-result');
  assert.equal(c.data, 'shared-result');
  assert.equal(cache.getStats().dedupedRequests, 2);
});
