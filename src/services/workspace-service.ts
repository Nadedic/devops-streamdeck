import fs from "node:fs";
import path from "node:path";
import { glob } from "fast-glob";
import { createLogger } from "../utils/logger.js";
import { GitService } from "./git-service.js";
import { ComposeService } from "./compose-service.js";

const logger = createLogger("WorkspaceService");

export interface ProjectConfig {
	workspacePath: string;
	isGitRepo: boolean;
	composeFiles: string[];
	framework?: string;
}

/**
 * Workspace detection and management service
 * Coordinates Git and Docker services based on detected project structure
 */
export class WorkspaceService {
	private static instance: WorkspaceService | null = null;
	private currentWorkspace: string | null = null;
	private projectConfig: ProjectConfig | null = null;
	private gitService: GitService | null = null;
	private composeServices: Map<string, ComposeService> = new Map();

	private constructor() {
		logger.info("WorkspaceService initialized");
		// Auto-detect workspace on startup
		this.detectWorkspace();
	}

	/**
	 * Get singleton instance
	 */
	static getInstance(): WorkspaceService {
		if (!WorkspaceService.instance) {
			WorkspaceService.instance = new WorkspaceService();
		}
		return WorkspaceService.instance;
	}

	/**
	 * Detect current workspace and configure services
	 */
	async detectWorkspace(workspacePath?: string): Promise<ProjectConfig | null> {
		try {
			// Use provided path or try to detect from environment
			const targetPath = workspacePath || this.detectWorkspacePath();

			if (!targetPath) {
				logger.warn("No workspace path provided or detected");
				return null;
			}

			logger.info(`Detecting workspace: ${targetPath}`);

			if (!fs.existsSync(targetPath)) {
				logger.error(`Workspace path does not exist: ${targetPath}`);
				return null;
			}

			// Check for Git repository
			const gitPath = path.join(targetPath, ".git");
			const isGitRepo = fs.existsSync(gitPath) && fs.statSync(gitPath).isDirectory();

			// Find docker-compose files
			const composeFiles = await glob(["**/docker-compose*.{yml,yaml}", "**/compose.{yml,yaml}"], {
				cwd: targetPath,
				absolute: true,
				ignore: ["**/node_modules/**", "**/venv/**", "**/.venv/**"],
				onlyFiles: true,
			});

			// Detect framework (basic detection)
			const framework = this.detectFramework(targetPath);

			this.projectConfig = {
				workspacePath: targetPath,
				isGitRepo,
				composeFiles,
				framework,
			};

			this.currentWorkspace = targetPath;

			logger.info(`Workspace detected:`, {
				path: targetPath,
				isGitRepo,
				composeCount: composeFiles.length,
				framework,
			});

			// Initialize services
			await this.initializeServices();

			return this.projectConfig;
		} catch (error) {
			logger.error("Error detecting workspace", error);
			return null;
		}
	}

	/**
	 * Try to detect workspace path from environment
	 */
	private detectWorkspacePath(): string | null {
		// Try current working directory first
		const cwd = process.cwd();
		if (this.isValidWorkspace(cwd)) {
			return cwd;
		}

		// Try common VS Code workspace environment variables
		const vscodeWorkspace = process.env.VSCODE_CWD || process.env.VSCODE_WORKSPACE_FOLDER;
		if (vscodeWorkspace && this.isValidWorkspace(vscodeWorkspace)) {
			return vscodeWorkspace;
		}

		// Fallback to user's home directory
		const homeDir = process.env.USERPROFILE || process.env.HOME;
		if (homeDir) {
			return homeDir;
		}

		return cwd;
	}

	/**
	 * Check if path is a valid workspace
	 */
	private isValidWorkspace(path: string): boolean {
		try {
			return fs.existsSync(path) && fs.statSync(path).isDirectory();
		} catch {
			return false;
		}
	}

	/**
	 * Detect project framework
	 */
	private detectFramework(workspacePath: string): string | undefined {
		// Check for package.json (Node.js)
		if (fs.existsSync(path.join(workspacePath, "package.json"))) {
			return "Node.js";
		}

		// Check for requirements.txt or setup.py (Python)
		if (
			fs.existsSync(path.join(workspacePath, "requirements.txt")) ||
			fs.existsSync(path.join(workspacePath, "setup.py")) ||
			fs.existsSync(path.join(workspacePath, "pyproject.toml"))
		) {
			return "Python";
		}

		// Check for pom.xml or build.gradle (Java)
		if (fs.existsSync(path.join(workspacePath, "pom.xml")) || fs.existsSync(path.join(workspacePath, "build.gradle"))) {
			return "Java";
		}

		// Check for Cargo.toml (Rust)
		if (fs.existsSync(path.join(workspacePath, "Cargo.toml"))) {
			return "Rust";
		}

		// Check for go.mod (Go)
		if (fs.existsSync(path.join(workspacePath, "go.mod"))) {
			return "Go";
		}

		return undefined;
	}

	/**
	 * Initialize services based on detected configuration
	 */
	private async initializeServices(): Promise<void> {
		if (!this.projectConfig) {
			return;
		}

		// Initialize Git service if repository detected
		if (this.projectConfig.isGitRepo) {
			try {
				this.gitService = new GitService(this.projectConfig.workspacePath);
				await this.gitService.initialize();
				logger.info("Git service initialized");
			} catch (error) {
				logger.error("Failed to initialize Git service", error);
				this.gitService = null;
			}
		}

		// Initialize Compose services for each docker-compose file
		this.composeServices.clear();
		for (const composeFile of this.projectConfig.composeFiles) {
			try {
				const service = new ComposeService(composeFile);
				await service.initialize();
				this.composeServices.set(composeFile, service);
				logger.info(`Compose service initialized for: ${composeFile}`);
			} catch (error) {
				logger.error(`Failed to initialize Compose service for ${composeFile}`, error);
			}
		}
	}

	/**
	 * Get Git service (null if not a Git repository)
	 */
	getGitService(): GitService | null {
		return this.gitService;
	}

	/**
	 * Get all Compose services
	 */
	getComposeServices(): Map<string, ComposeService> {
		return this.composeServices;
	}

	/**
	 * Get primary Compose service (first one found)
	 */
	getPrimaryComposeService(): ComposeService | null {
		const services = Array.from(this.composeServices.values());
		return services.length > 0 ? services[0] : null;
	}

	/**
	 * Get Compose service by file path
	 */
	getComposeService(composePath: string): ComposeService | null {
		return this.composeServices.get(composePath) || null;
	}

	/**
	 * Get current project configuration
	 */
	getProjectConfig(): ProjectConfig | null {
		return this.projectConfig;
	}

	/**
	 * Get current workspace path
	 */
	getWorkspacePath(): string | null {
		return this.currentWorkspace;
	}

	/**
	 * Manually set workspace path and re-detect
	 */
	async setWorkspacePath(workspacePath: string): Promise<ProjectConfig | null> {
		logger.info(`Manually setting workspace: ${workspacePath}`);
		return await this.detectWorkspace(workspacePath);
	}

	/**
	 * Clean up all services
	 */
	async dispose(): Promise<void> {
		logger.info("Disposing WorkspaceService");

		if (this.gitService) {
			await this.gitService.dispose();
			this.gitService = null;
		}

		for (const service of this.composeServices.values()) {
			await service.dispose();
		}
		this.composeServices.clear();

		this.projectConfig = null;
		this.currentWorkspace = null;
	}
}

/**
 * Get singleton instance
 */
export function getWorkspaceService(): WorkspaceService {
	return WorkspaceService.getInstance();
}
