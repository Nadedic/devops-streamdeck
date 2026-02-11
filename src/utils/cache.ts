/**
 * TTL-based cache utility for caching expensive operations
 */

export interface CachedValue<T> {
	value: T;
	timestamp: number;
	ttl: number;
}

export class Cache {
	private store = new Map<string, CachedValue<any>>();

	/**
	 * Store a value with TTL in milliseconds
	 */
	set<T>(key: string, value: T, ttl: number): void {
		this.store.set(key, {
			value,
			timestamp: Date.now(),
			ttl,
		});
	}

	/**
	 * Get a value if it exists and hasn't expired
	 * Returns null if not found or expired
	 */
	get<T>(key: string): T | null {
		const cached = this.store.get(key);
		if (!cached) {
			return null;
		}

		if (Date.now() - cached.timestamp > cached.ttl) {
			this.store.delete(key);
			return null;
		}

		return cached.value as T;
	}

	/**
	 * Check if a key exists and is valid
	 */
	has(key: string): boolean {
		return this.get(key) !== null;
	}

	/**
	 * Invalidate a specific key
	 */
	invalidate(key: string): void {
		this.store.delete(key);
	}

	/**
	 * Invalidate all keys matching a pattern (prefix)
	 */
	invalidatePattern(pattern: string): void {
		for (const key of this.store.keys()) {
			if (key.startsWith(pattern)) {
				this.store.delete(key);
			}
		}
	}

	/**
	 * Clear all cached values
	 */
	clear(): void {
		this.store.clear();
	}

	/**
	 * Get number of cached entries
	 */
	size(): number {
		// Clean up expired entries first
		const now = Date.now();
		for (const [key, cached] of this.store.entries()) {
			if (now - cached.timestamp > cached.ttl) {
				this.store.delete(key);
			}
		}
		return this.store.size;
	}
}

/**
 * Singleton cache instance for shared use
 */
let globalCache: Cache | null = null;

export function getCache(): Cache {
	if (!globalCache) {
		globalCache = new Cache();
	}
	return globalCache;
}
