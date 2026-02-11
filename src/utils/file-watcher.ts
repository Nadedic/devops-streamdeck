import chokidar, { FSWatcher } from "chokidar";
import path from "node:path";
import { createLogger } from "./logger.js";

const logger = createLogger("FileWatcher");

/**
 * Git file watcher for detecting repository changes
 */
export class GitFileWatcher {
	private watcher: FSWatcher | null = null;
	private callbacks: Set<() => void> = new Set();
	private debounceTimer: NodeJS.Timeout | null = null;
	private readonly debounceMs = 100;

	constructor(private repoPath: string) {}

	/**
	 * Start watching Git directory for changes
	 */
	start(): void {
		if (this.watcher) {
			logger.warn("Watcher already started");
			return;
		}

		const watchPaths = [
			path.join(this.repoPath, ".git", "refs", "heads"), // Branch changes
			path.join(this.repoPath, ".git", "HEAD"), // Checkout changes
			path.join(this.repoPath, ".git", "index"), // Staging changes
			path.join(this.repoPath, ".git", "FETCH_HEAD"), // Fetch changes
		];

		logger.info(`Starting watcher for: ${this.repoPath}`);

		this.watcher = chokidar.watch(watchPaths, {
			persistent: true,
			ignoreInitial: true,
			awaitWriteFinish: {
				stabilityThreshold: 50,
				pollInterval: 25,
			},
		});

		this.watcher.on("change", (path) => {
			logger.debug(`Git file changed: ${path}`);
			this.notifyListeners();
		});

		this.watcher.on("add", (path) => {
			logger.debug(`Git file added: ${path}`);
			this.notifyListeners();
		});

		this.watcher.on("unlink", (path) => {
			logger.debug(`Git file removed: ${path}`);
			this.notifyListeners();
		});

		this.watcher.on("error", (error) => {
			logger.error("Watcher error", error);
		});
	}

	/**
	 * Register a callback for file changes (debounced)
	 */
	onChange(callback: () => void): void {
		this.callbacks.add(callback);
	}

	/**
	 * Unregister a callback
	 */
	offChange(callback: () => void): void {
		this.callbacks.delete(callback);
	}

	/**
	 * Notify all listeners (debounced to prevent spam)
	 */
	private notifyListeners(): void {
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
		}

		this.debounceTimer = setTimeout(() => {
			logger.debug(`Notifying ${this.callbacks.size} listeners`);
			for (const callback of this.callbacks) {
				try {
					callback();
				} catch (error) {
					logger.error("Error in watcher callback", error);
				}
			}
		}, this.debounceMs);
	}

	/**
	 * Stop watching and clean up
	 */
	async dispose(): Promise<void> {
		if (this.debounceTimer) {
			clearTimeout(this.debounceTimer);
			this.debounceTimer = null;
		}

		if (this.watcher) {
			logger.info(`Stopping watcher for: ${this.repoPath}`);
			await this.watcher.close();
			this.watcher = null;
		}

		this.callbacks.clear();
	}
}
