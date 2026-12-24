import "server-only";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * Bộ đệm TTL trong bộ nhớ (kèm gộp lời gọi đồng thời — single-flight).
 * Khi bộ đệm hết hạn, 100 request đến cùng lúc chỉ kích hoạt 1 lần `loader()`.
 */
export async function getOrLoad<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }
  const pending = inflight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }
  const promise = loader()
    .then((value) => {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

/** Xóa 1 khóa hoặc mọi khóa bắt đầu bằng tiền tố. */
export function invalidateCache(keyOrPrefix: string): void {
  store.delete(keyOrPrefix);
  for (const k of store.keys()) {
    if (k.startsWith(keyOrPrefix)) store.delete(k);
  }
}
