/**
 * Lightweight in-memory cache utility
 */

interface CacheItem<T> {
  value: T;
  expiry: number | null; // Unix timestamp in ms, or null if it doesn't expire
}

class Cache {
  private cache: Map<string, CacheItem<any>>;
  private defaultTTL: number; // default Time To Live in milliseconds

  /**
   * @param defaultTTL Default time-to-live in milliseconds (e.g. 5 minutes = 300000)
   */
  constructor(defaultTTL: number = 5 * 60 * 1000) {
    this.cache = new Map();
    this.defaultTTL = defaultTTL;
  }

  /**
   * Get an item from the cache. Returns undefined if not found or expired.
   */
  get<T>(key: string): T | undefined {
    const item = this.cache.get(key);
    
    if (!item) {
      return undefined;
    }

    // Check if expired
    if (item.expiry !== null && Date.now() > item.expiry) {
      this.cache.delete(key);
      return undefined;
    }

    return item.value as T;
  }

  /**
   * Set an item in the cache
   * @param key Cache key
   * @param value Value to cache
   * @param ttl Optional TTL in milliseconds. Pass 0 for no expiration.
   */
  set<T>(key: string, value: T, ttl: number = this.defaultTTL): void {
    const expiry = ttl > 0 ? Date.now() + ttl : null;
    this.cache.set(key, { value, expiry });
  }

  /**
   * Delete an item from the cache
   */
  delete(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Clear all items from the cache
   */
  clear(): void {
    this.cache.clear();
  }
}

// Export a singleton instance
export const appCache = new Cache();
