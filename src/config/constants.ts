/**
 * Configuration constants for the DevOps Stream Deck plugin
 */

/**
 * Cache time-to-live (TTL) values in milliseconds
 *
 * These values determine how long cached data remains valid before requiring refresh.
 * Shorter TTLs provide fresher data at the cost of more frequent API calls.
 */
export const CACHE_TTL = {
	/** File status (modified, staged, untracked) - fast-changing data */
	FILE_STATUS: 1500,

	/** Current branch name - changes moderately */
	CURRENT_BRANCH: 2000,

	/** Remote status (ahead/behind counts) - network operation, cached longer */
	REMOTE_STATUS: 3000,

	/** Docker container list and status */
	CONTAINERS: 3000,

	/** Docker Compose service status */
	SERVICES_STATUS: 3000,

	/** Recent commit history */
	RECENT_COMMITS: 10000,

	/** Docker image list */
	IMAGES: 10000,

	/** Recent branch list - relatively stable data */
	RECENT_BRANCHES: 30000,
} as const;

/**
 * Polling intervals for Stream Deck actions
 */
export const POLL_INTERVALS = {
	/** Backup polling interval for actions when file watcher is active */
	ACTION_BACKUP: 3000,
} as const;

/**
 * Operation timeout values in milliseconds
 *
 * Prevents operations from hanging indefinitely on network issues or long-running processes.
 */
export const OPERATION_TIMEOUTS = {
	/** Default timeout for Git operations (fetch, pull, push, checkout) */
	GIT_DEFAULT: 120000, // 2 minutes

	/** Default timeout for Docker Compose commands */
	COMPOSE_DEFAULT: 120000, // 2 minutes

	/** Timeout for docker-compose up with build */
	COMPOSE_BUILD: 300000, // 5 minutes

	/** Timeout for docker-compose pull (image download) */
	COMPOSE_PULL: 600000, // 10 minutes

	/** Timeout for image build operations */
	BUILD: 600000, // 10 minutes
} as const;
