import Docker, { ContainerInfo, ImageInfo, Container } from "dockerode";
import { createLogger } from "../utils/logger.js";
import { Cache } from "../utils/cache.js";
import { CACHE_TTL } from "../config/constants.js";

const logger = createLogger("DockerService");

export interface ContainerStatus {
	id: string;
	name: string;
	image: string;
	state: string;
	status: string;
	created: number;
}

export interface ContainerStats {
	cpuPercent: number;
	memoryUsage: number;
	memoryLimit: number;
	memoryPercent: number;
}

export interface ImageStatus {
	id: string;
	tags: string[];
	size: number;
	created: number;
}

export interface PruneResult {
	imagesDeleted: number;
	spaceReclaimed: number;
}

/**
 * Docker operations service
 */
export class DockerService {
	private docker: Docker;
	private cache: Cache;
	private isAvailable: boolean = false;

	constructor() {
		this.docker = new Docker();
		this.cache = new Cache();
		logger.info("DockerService created");
	}

	/**
	 * Initialize and verify Docker is available
	 */
	async initialize(): Promise<void> {
		try {
			await this.docker.ping();
			this.isAvailable = true;
			logger.info("Docker daemon is available");
		} catch (error) {
			this.isAvailable = false;
			logger.error("Docker daemon is not available", error);
			throw new Error("Docker daemon is not running");
		}
	}

	/**
	 * Check if Docker is available
	 */
	async isDockerAvailable(): Promise<boolean> {
		if (!this.isAvailable) {
			try {
				await this.docker.ping();
				this.isAvailable = true;
			} catch {
				this.isAvailable = false;
			}
		}
		return this.isAvailable;
	}

	/**
	 * Get all containers (cached)
	 */
	async getContainers(all: boolean = true): Promise<ContainerStatus[]> {
		const cacheKey = `containers-${all}`;
		const cached = this.cache.get<ContainerStatus[]>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const containers: ContainerInfo[] = await this.docker.listContainers({ all });

			const status: ContainerStatus[] = containers.map((c) => ({
				id: c.Id.substring(0, 12),
				name: c.Names[0].replace(/^\//, ""),
				image: c.Image,
				state: c.State,
				status: c.Status,
				created: c.Created,
			}));

			this.cache.set(cacheKey, status, CACHE_TTL.CONTAINERS);
			return status;
		} catch (error) {
			logger.error("Failed to get containers", error);
			return [];
		}
	}

	/**
	 * Get container by name or ID
	 */
	async getContainer(nameOrId: string): Promise<ContainerStatus | null> {
		try {
			const containers = await this.getContainers(true);
			return containers.find((c) => c.id === nameOrId || c.name === nameOrId) || null;
		} catch (error) {
			logger.error(`Failed to get container ${nameOrId}`, error);
			return null;
		}
	}

	/**
	 * Get container stats
	 */
	async getContainerStats(nameOrId: string): Promise<ContainerStats | null> {
		try {
			const container: Container = this.docker.getContainer(nameOrId);
			const stats = await container.stats({ stream: false });

			// Calculate CPU percentage
			const cpuDelta = stats.cpu_stats.cpu_usage.total_usage - (stats.precpu_stats.cpu_usage?.total_usage || 0);
			const systemDelta = stats.cpu_stats.system_cpu_usage - (stats.precpu_stats.system_cpu_usage || 0);
			const cpuPercent = (cpuDelta / systemDelta) * stats.cpu_stats.online_cpus * 100;

			// Calculate memory percentage
			const memoryUsage = stats.memory_stats.usage || 0;
			const memoryLimit = stats.memory_stats.limit || 1;
			const memoryPercent = (memoryUsage / memoryLimit) * 100;

			return {
				cpuPercent: Math.round(cpuPercent * 10) / 10,
				memoryUsage,
				memoryLimit,
				memoryPercent: Math.round(memoryPercent * 10) / 10,
			};
		} catch (error) {
			logger.error(`Failed to get stats for container ${nameOrId}`, error);
			return null;
		}
	}

	/**
	 * Start container
	 */
	async startContainer(nameOrId: string): Promise<void> {
		try {
			logger.info(`Starting container: ${nameOrId}`);
			const container = this.docker.getContainer(nameOrId);
			await container.start();
			logger.info(`Container started: ${nameOrId}`);
			this.cache.clear();
		} catch (error) {
			logger.error(`Failed to start container ${nameOrId}`, error);
			throw error;
		}
	}

	/**
	 * Stop container
	 */
	async stopContainer(nameOrId: string, timeout: number = 10): Promise<void> {
		try {
			logger.info(`Stopping container: ${nameOrId}`);
			const container = this.docker.getContainer(nameOrId);
			await container.stop({ t: timeout });
			logger.info(`Container stopped: ${nameOrId}`);
			this.cache.clear();
		} catch (error) {
			logger.error(`Failed to stop container ${nameOrId}`, error);
			throw error;
		}
	}

	/**
	 * Restart container
	 */
	async restartContainer(nameOrId: string, timeout: number = 10): Promise<void> {
		try {
			logger.info(`Restarting container: ${nameOrId}`);
			const container = this.docker.getContainer(nameOrId);
			await container.restart({ t: timeout });
			logger.info(`Container restarted: ${nameOrId}`);
			this.cache.clear();
		} catch (error) {
			logger.error(`Failed to restart container ${nameOrId}`, error);
			throw error;
		}
	}

	/**
	 * Get all images (cached)
	 */
	async getImages(): Promise<ImageStatus[]> {
		const cacheKey = "images";
		const cached = this.cache.get<ImageStatus[]>(cacheKey);
		if (cached) {
			return cached;
		}

		try {
			const images: ImageInfo[] = await this.docker.listImages();

			const status: ImageStatus[] = images.map((img) => ({
				id: img.Id.replace("sha256:", "").substring(0, 12),
				tags: img.RepoTags || ["<none>"],
				size: img.Size,
				created: img.Created,
			}));

			this.cache.set(cacheKey, status, CACHE_TTL.IMAGES);
			return status;
		} catch (error) {
			logger.error("Failed to get images", error);
			return [];
		}
	}

	/**
	 * Prune unused images
	 */
	async pruneImages(all: boolean = false): Promise<PruneResult> {
		try {
			logger.info(`Pruning images (all: ${all})`);

			const result = await this.docker.pruneImages({
				filters: all ? {} : { dangling: { false: true } },
			});

			const spaceReclaimed = result.SpaceReclaimed || 0;
			const imagesDeleted = result.ImagesDeleted?.length || 0;

			logger.info(`Pruned ${imagesDeleted} images, reclaimed ${spaceReclaimed} bytes`);

			this.cache.clear();

			return {
				imagesDeleted,
				spaceReclaimed,
			};
		} catch (error) {
			logger.error("Failed to prune images", error);
			throw error;
		}
	}

	/**
	 * Get Docker system info
	 */
	async getSystemInfo(): Promise<any> {
		try {
			return await this.docker.info();
		} catch (error) {
			logger.error("Failed to get Docker system info", error);
			return null;
		}
	}

	/**
	 * Clean up
	 */
	async dispose(): Promise<void> {
		logger.info("Disposing DockerService");
		this.cache.clear();
	}
}
