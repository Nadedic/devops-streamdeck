import simpleGit, { SimpleGit, StatusResult, BranchSummary, DefaultLogFields, LogResult } from "simple-git";
import { createLogger } from "../utils/logger.js";
import { Cache } from "../utils/cache.js";
import { GitFileWatcher } from "../utils/file-watcher.js";
import { CACHE_TTL } from "../config/constants.js";

const logger = createLogger("GitService");

export interface BranchStatus {
	ahead: number;
	behind: number;
	current: string;
	tracking?: string;
}

export interface FileStatus {
	modified: string[];
	added: string[];
	deleted: string[];
	renamed: string[];
	staged: string[];
	untracked: string[];
}

/**
 * Git operations service with caching and file watching
 */
export class GitService {
	private git: SimpleGit;
	private cache: Cache;
	private watcher: GitFileWatcher;
	private changeCallbacks: Set<() => void> = new Set();

	constructor(private repoPath: string) {
		this.git = simpleGit(repoPath);
		this.cache = new Cache();
		this.watcher = new GitFileWatcher(repoPath);

		logger.info(`GitService created for: ${repoPath}`);
	}

	/**
	 * Initialize service and start file watcher
	 */
	async initialize(): Promise<void> {
		try {
			// Verify it's a git repository
			const isRepo = await this.git.checkIsRepo();
			if (!isRepo) {
				throw new Error("Not a Git repository");
			}

			// Start file watcher
			this.watcher.start();

			// Register watcher callback to invalidate cache
			this.watcher.onChange(() => {
				logger.debug("Git files changed, invalidating cache");
				this.cache.clear();
				this.notifyChangeListeners();
			});

			logger.info("GitService initialized successfully");
		} catch (error) {
			logger.error("Failed to initialize GitService", error);
			throw error;
		}
	}

	/**
	 * Register callback for Git changes
	 */
	onChange(callback: () => void): void {
		this.changeCallbacks.add(callback);
	}

	/**
	 * Unregister callback
	 */
	offChange(callback: () => void): void {
		this.changeCallbacks.delete(callback);
	}

	/**
	 * Notify all change listeners
	 */
	private notifyChangeListeners(): void {
		for (const callback of this.changeCallbacks) {
			try {
				callback();
			} catch (error) {
				logger.error("Error in change callback", error);
			}
		}
	}

	/**
	 * Get current branch name (cached)
	 */
	async getCurrentBranch(): Promise<string> {
		const cacheKey = "current-branch";
		const cached = this.cache.get<string>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const branch = await this.git.revparse(["--abbrev-ref", "HEAD"]);
			const trimmed = branch.trim();
			this.cache.set(cacheKey, trimmed, CACHE_TTL.CURRENT_BRANCH);
			return trimmed;
		} catch (error) {
			logger.error("Failed to get current branch", error);
			return "unknown";
		}
	}

	/**
	 * Get file status (cached)
	 */
	async getStatus(): Promise<FileStatus> {
		const cacheKey = "file-status";
		const cached = this.cache.get<FileStatus>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const status: StatusResult = await this.git.status();

			const fileStatus: FileStatus = {
				modified: status.modified,
				added: status.created,
				deleted: status.deleted,
				renamed: status.renamed.map((r) => r.to),
				staged: status.staged,
				untracked: status.not_added,
			};

			this.cache.set(cacheKey, fileStatus, CACHE_TTL.FILE_STATUS);
			return fileStatus;
		} catch (error) {
			logger.error("Failed to get file status", error);
			return {
				modified: [],
				added: [],
				deleted: [],
				renamed: [],
				staged: [],
				untracked: [],
			};
		}
	}

	/**
	 * Get ahead/behind status relative to remote (cached)
	 */
	async getRemoteStatus(): Promise<BranchStatus> {
		const cacheKey = "remote-status";
		const cached = this.cache.get<BranchStatus>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const branch = await this.getCurrentBranch();
			const status = await this.git.status();

			const branchStatus: BranchStatus = {
				current: branch,
				ahead: status.ahead,
				behind: status.behind,
				tracking: status.tracking || undefined,
			};

			this.cache.set(cacheKey, branchStatus, CACHE_TTL.REMOTE_STATUS);
			return branchStatus;
		} catch (error) {
			logger.error("Failed to get remote status", error);
			const branch = await this.getCurrentBranch();
			return {
				current: branch,
				ahead: 0,
				behind: 0,
			};
		}
	}

	/**
	 * Get list of recent branches (cached)
	 */
	async getRecentBranches(limit: number = 10): Promise<string[]> {
		const cacheKey = `recent-branches-${limit}`;
		const cached = this.cache.get<string[]>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const branches: BranchSummary = await this.git.branch();
			const current = branches.current;

			// Sort by most recently used (local branches only)
			const localBranches = Object.keys(branches.branches)
				.filter((name) => !name.startsWith("remotes/"))
				.filter((name) => name !== current) // Exclude current branch
				.slice(0, limit);

			// Current branch first, then others
			const recentBranches = [current, ...localBranches];

			this.cache.set(cacheKey, recentBranches, CACHE_TTL.RECENT_BRANCHES);
			return recentBranches;
		} catch (error) {
			logger.error("Failed to get recent branches", error);
			return [];
		}
	}

	/**
	 * Get recent commits (cached)
	 */
	async getRecentCommits(limit: number = 10): Promise<LogResult<DefaultLogFields>> {
		const cacheKey = `recent-commits-${limit}`;
		const cached = this.cache.get<LogResult<DefaultLogFields>>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const log = await this.git.log({ maxCount: limit });
			this.cache.set(cacheKey, log, CACHE_TTL.RECENT_COMMITS);
			return log;
		} catch (error) {
			logger.error("Failed to get recent commits", error);
			return { all: [], latest: null, total: 0 };
		}
	}

	/**
	 * Smart commit: Auto-stage modified files and commit
	 */
	async smartCommit(message: string, stageAll: boolean = false): Promise<void> {
		try {
			logger.info(`Smart commit: ${message}`);

			if (stageAll) {
				// Stage all changes including new files
				await this.git.add(".");
			} else {
				// Only stage modified files (not new files)
				const status = await this.getStatus();
				if (status.modified.length > 0 || status.deleted.length > 0) {
					await this.git.add(status.modified);
					if (status.deleted.length > 0) {
						await this.git.add(status.deleted);
					}
				}
			}

			// Commit with message
			await this.git.commit(message);

			logger.info("Commit successful");

			// Invalidate cache
			this.cache.clear();
			this.notifyChangeListeners();
		} catch (error) {
			logger.error("Smart commit failed", error);
			throw error;
		}
	}

	/**
	 * Safe push with --force-with-lease
	 */
	async safePush(force: boolean = false): Promise<void> {
		try {
			logger.info(`Safe push (force: ${force})`);

			const branch = await this.getCurrentBranch();

			if (force) {
				// Use --force-with-lease for safer force push
				await this.git.push("origin", branch, ["--force-with-lease"]);
			} else {
				await this.git.push("origin", branch);
			}

			logger.info("Push successful");

			// Invalidate cache
			this.cache.clear();
			this.notifyChangeListeners();
		} catch (error) {
			logger.error("Push failed", error);
			throw error;
		}
	}

	/**
	 * Pull with automatic stash if needed
	 */
	async smartPull(): Promise<void> {
		try {
			logger.info("Smart pull");

			const status = await this.getStatus();
			const hasChanges =
				status.modified.length > 0 ||
				status.added.length > 0 ||
				status.deleted.length > 0 ||
				status.staged.length > 0;

			let stashed = false;

			if (hasChanges) {
				logger.info("Uncommitted changes detected, stashing");
				await this.git.stash(["push", "-m", "Auto-stash before pull"]);
				stashed = true;
			}

			// Pull with rebase
			await this.git.pull("origin", await this.getCurrentBranch(), ["--rebase"]);

			if (stashed) {
				logger.info("Re-applying stashed changes");
				try {
					await this.git.stash(["pop"]);
				} catch (popError) {
					logger.warn("Failed to pop stash, you may need to resolve conflicts manually", popError);

					// List remaining stashes for user information
					try {
						const stashes = await this.git.stashList();
						throw new Error(
							`Stash pop failed - ${stashes.total} stash(es) remaining. Run 'git stash pop' manually to resolve conflicts.`
						);
					} catch (listError) {
						// If we can't list stashes, provide generic recovery instructions
						throw new Error("Stash pop failed - run 'git stash pop' manually to resolve conflicts");
					}
				}
			}

			logger.info("Pull successful");

			// Invalidate cache
			this.cache.clear();
			this.notifyChangeListeners();
		} catch (error) {
			logger.error("Pull failed", error);
			throw error;
		}
	}

	/**
	 * Checkout branch
	 */
	async checkoutBranch(branch: string): Promise<void> {
		try {
			logger.info(`Checking out branch: ${branch}`);

			await this.git.checkout(branch);

			logger.info("Checkout successful");

			// Invalidate cache
			this.cache.clear();
			this.notifyChangeListeners();
		} catch (error) {
			logger.error("Checkout failed", error);
			throw error;
		}
	}

	/**
	 * Fetch from remote
	 */
	async fetch(): Promise<void> {
		try {
			logger.info("Fetching from remote");

			await this.git.fetch();

			logger.info("Fetch successful");

			// Invalidate remote status cache
			this.cache.invalidate("remote-status");
			this.notifyChangeListeners();
		} catch (error) {
			logger.error("Fetch failed", error);
			throw error;
		}
	}

	/**
	 * Get repository info
	 */
	async getRepoInfo(): Promise<{ path: string; remote?: string }> {
		try {
			const remotes = await this.git.getRemotes(true);
			const originRemote = remotes.find((r) => r.name === "origin");

			return {
				path: this.repoPath,
				remote: originRemote?.refs.fetch,
			};
		} catch (error) {
			logger.error("Failed to get repo info", error);
			return { path: this.repoPath };
		}
	}

	/**
	 * Clean up and dispose resources
	 */
	async dispose(): Promise<void> {
		logger.info("Disposing GitService");
		await this.watcher.dispose();
		this.cache.clear();
		this.changeCallbacks.clear();
	}
}
