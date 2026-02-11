import { exec } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { createLogger } from "../utils/logger.js";
import { Cache } from "../utils/cache.js";
import { DockerService, ContainerStatus } from "./docker-service.js";
import { CACHE_TTL } from "../config/constants.js";

const execAsync = promisify(exec);
const logger = createLogger("ComposeService");

export interface ServiceStatus {
	name: string;
	state: "running" | "stopped" | "unhealthy" | "unknown";
	containerId?: string;
	containerName?: string;
}

export interface ComposeConfig {
	version?: string;
	services: Record<string, any>;
}

/**
 * Docker Compose operations service
 */
export class ComposeService {
	private cache: Cache;
	private dockerService: DockerService;
	private composeDir: string;
	private composeFile: string;
	private projectName: string;
	private config: ComposeConfig | null = null;
	private composeCommand: string = "docker compose"; // Will be detected during initialization

	constructor(private composePath: string) {
		this.cache = new Cache();
		this.dockerService = new DockerService();
		this.composeDir = path.dirname(composePath);
		this.composeFile = path.basename(composePath);
		this.projectName = this.extractProjectName();

		logger.info(`ComposeService created for: ${composePath}`);
	}

	/**
	 * Extract project name from compose file path
	 */
	private extractProjectName(): string {
		// Use directory name as project name (default docker-compose behavior)
		return path.basename(this.composeDir).toLowerCase().replace(/[^a-z0-9]/g, "");
	}

	/**
	 * Initialize service
	 */
	async initialize(): Promise<void> {
		try {
			// Detect Docker Compose CLI version
			await this.detectComposeCommand();

			// Verify compose file exists
			if (!fs.existsSync(this.composePath)) {
				throw new Error(`Compose file not found: ${this.composePath}`);
			}

			// Parse compose file
			await this.parseComposeFile();

			// Initialize Docker service
			await this.dockerService.initialize();

			logger.info("ComposeService initialized successfully");
		} catch (error) {
			logger.error("Failed to initialize ComposeService", error);
			throw error;
		}
	}

	/**
	 * Detect which Docker Compose command is available (v2 or v1)
	 */
	private async detectComposeCommand(): Promise<void> {
		try {
			// Try Docker Compose v2 (docker compose)
			await execAsync("docker compose version");
			this.composeCommand = "docker compose";
			logger.info("Detected Docker Compose v2 (docker compose)");
		} catch {
			// Fall back to Docker Compose v1 (docker-compose)
			try {
				await execAsync("docker-compose version");
				this.composeCommand = "docker-compose";
				logger.info("Detected Docker Compose v1 (docker-compose)");
			} catch {
				logger.warn("Neither docker compose nor docker-compose found, using docker compose");
				this.composeCommand = "docker compose";
			}
		}
	}

	/**
	 * Parse docker-compose.yml file
	 */
	private async parseComposeFile(): Promise<void> {
		try {
			const content = fs.readFileSync(this.composePath, "utf-8");
			this.config = yaml.load(content) as ComposeConfig;
			logger.debug(`Parsed compose file with ${Object.keys(this.config.services).length} services`);
		} catch (error) {
			logger.error("Failed to parse compose file", error);
			throw error;
		}
	}

	/**
	 * Get list of service names from compose file
	 */
	getServiceNames(): string[] {
		if (!this.config) {
			return [];
		}
		return Object.keys(this.config.services);
	}

	/**
	 * Execute docker-compose command
	 */
	private async execCompose(args: string[], options?: { timeout?: number }): Promise<string> {
		const command = `${this.composeCommand} -f "${this.composeFile}" -p "${this.projectName}" ${args.join(" ")}`;

		try {
			logger.debug(`Executing: ${command}`);

			const { stdout, stderr } = await execAsync(command, {
				cwd: this.composeDir,
				timeout: options?.timeout || 120000, // 2 minute default timeout
			});

			if (stderr && !stderr.includes("WARNING")) {
				logger.warn(`Compose stderr: ${stderr}`);
			}

			return stdout;
		} catch (error: any) {
			logger.error(`Compose command failed: ${command}`, error);
			throw new Error(`Docker Compose error: ${error.message}`);
		}
	}

	/**
	 * Get status of all services (cached)
	 */
	async getServicesStatus(): Promise<ServiceStatus[]> {
		const cacheKey = "services-status";
		const cached = this.cache.get<ServiceStatus[]>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const serviceNames = this.getServiceNames();
			const containers = await this.dockerService.getContainers(true);

			// Match containers to services by project name
			const status: ServiceStatus[] = serviceNames.map((serviceName) => {
				// Find container matching this service
				const containerName = `${this.projectName}_${serviceName}`;
				const container = containers.find(
					(c) => c.name.startsWith(containerName) || c.name.includes(`${this.projectName}-${serviceName}`)
				);

				if (!container) {
					return {
						name: serviceName,
						state: "stopped" as const,
					};
				}

				// Determine state
				let state: "running" | "stopped" | "unhealthy" | "unknown";
				if (container.state === "running") {
					// Check health status
					if (container.status.includes("unhealthy")) {
						state = "unhealthy";
					} else {
						state = "running";
					}
				} else if (container.state === "exited") {
					state = "stopped";
				} else {
					state = "unknown";
				}

				return {
					name: serviceName,
					state,
					containerId: container.id,
					containerName: container.name,
				};
			});

			this.cache.set(cacheKey, status, CACHE_TTL.SERVICES_STATUS);
			return status;
		} catch (error) {
			logger.error("Failed to get services status", error);
			return this.getServiceNames().map((name) => ({
				name,
				state: "unknown" as const,
			}));
		}
	}

	/**
	 * Start services with build
	 */
	async up(options?: { build?: boolean; detached?: boolean }): Promise<void> {
		try {
			const args = ["up"];

			if (options?.detached !== false) {
				args.push("-d"); // Detached by default
			}

			if (options?.build) {
				args.push("--build");
			}

			logger.info(`Starting compose stack: ${this.projectName}`);
			await this.execCompose(args, { timeout: 300000 }); // 5 minute timeout for build
			logger.info("Compose up successful");

			this.cache.clear();
		} catch (error) {
			logger.error("Compose up failed", error);
			throw error;
		}
	}

	/**
	 * Stop services
	 */
	async down(options?: { volumes?: boolean }): Promise<void> {
		try {
			const args = ["down"];

			if (options?.volumes) {
				args.push("-v"); // Remove volumes
			}

			logger.info(`Stopping compose stack: ${this.projectName}`);
			await this.execCompose(args);
			logger.info("Compose down successful");

			this.cache.clear();
		} catch (error) {
			logger.error("Compose down failed", error);
			throw error;
		}
	}

	/**
	 * Restart specific service or all services
	 */
	async restart(serviceName?: string): Promise<void> {
		try {
			const args = ["restart"];

			if (serviceName) {
				args.push(serviceName);
				logger.info(`Restarting service: ${serviceName}`);
			} else {
				logger.info("Restarting all services");
			}

			await this.execCompose(args);
			logger.info("Compose restart successful");

			this.cache.clear();
		} catch (error) {
			logger.error("Compose restart failed", error);
			throw error;
		}
	}

	/**
	 * Build services
	 */
	async build(serviceName?: string): Promise<void> {
		try {
			const args = ["build"];

			if (serviceName) {
				args.push(serviceName);
				logger.info(`Building service: ${serviceName}`);
			} else {
				logger.info("Building all services");
			}

			await this.execCompose(args, { timeout: 600000 }); // 10 minute timeout
			logger.info("Compose build successful");

			this.cache.clear();
		} catch (error) {
			logger.error("Compose build failed", error);
			throw error;
		}
	}

	/**
	 * Pull images for services
	 */
	async pull(): Promise<void> {
		try {
			logger.info("Pulling images for compose stack");
			await this.execCompose(["pull"], { timeout: 600000 }); // 10 minute timeout
			logger.info("Compose pull successful");

			this.cache.clear();
		} catch (error) {
			logger.error("Compose pull failed", error);
			throw error;
		}
	}

	/**
	 * Get logs for service
	 */
	async logs(serviceName?: string, tail: number = 100): Promise<string> {
		try {
			const args = ["logs", "--tail", tail.toString()];

			if (serviceName) {
				args.push(serviceName);
			}

			const output = await this.execCompose(args);
			return output;
		} catch (error) {
			logger.error("Failed to get compose logs", error);
			throw error;
		}
	}

	/**
	 * Get compose file path
	 */
	getComposePath(): string {
		return this.composePath;
	}

	/**
	 * Get project name
	 */
	getProjectName(): string {
		return this.projectName;
	}

	/**
	 * Clean up
	 */
	async dispose(): Promise<void> {
		logger.info("Disposing ComposeService");
		this.cache.clear();
		await this.dockerService.dispose();
	}
}
