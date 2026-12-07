import type { TokenStats } from '../types/music.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TokenSaverCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private maxEntries: number;
  private stats = {
    dataApiTokensUsed: 0, // Zero-token InnerTube engine
    innertubeRequests: 0,
    cacheHits: 0,
    cacheMisses: 0,
    dedupedRequests: 0,
  };

  constructor(maxEntries = 300) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh LRU recency
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  async getOrFetch<T>(
    key: string,
    ttlMs: number,
    fetcher: () => Promise<T>,
    nowFn: () => number = () => Date.now(),
    shouldCache: (value: T) => boolean = () => true
  ): Promise<{ data: T; cached: boolean }> {
    const cachedVal = this.get<T>(key, nowFn());
    if (cachedVal !== undefined) {
      this.stats.cacheHits += 1;
      return { data: cachedVal, cached: true };
    }

    const pending = this.inflight.get(key);
    if (pending) {
      this.stats.dedupedRequests += 1;
      const data = (await pending) as T;
      return { data, cached: true };
    }

    this.stats.cacheMisses += 1;
    this.stats.innertubeRequests += 1;

    const promise = fetcher()
      .then((res) => {
        if (shouldCache(res)) {
          this.set(key, res, ttlMs, nowFn());
        }
        return res;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    const data = await promise;
    return { data, cached: false };
  }

  getStats(): TokenStats {
    const total = this.stats.cacheHits + this.stats.cacheMisses;
    const hitRatePercent = total > 0 ? Math.round((this.stats.cacheHits / total) * 100) : 100;
    return {
      ...this.stats,
      cacheEntries: this.store.size,
      hitRatePercent,
    };
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }
}

export const ytmCache = new TokenSaverCache(400);
