/**
 * Docker services grid SVG generator
 */

import { escapeXml, toDataURI } from "../utils/svg-utils";

const CANVAS_SIZE = 144;

export interface ServiceInfo {
	name: string;
	state: "running" | "stopped" | "unhealthy" | "unknown";
}

export interface ServiceGridOptions {
	services: ServiceInfo[];
	title?: string;
}

/**
 * Generate a grid showing Docker service states
 */
export function generateServiceGrid(options: ServiceGridOptions): string {
	const bgColor = "#1e1e1e";
	const textColor = "#ffffff";

	const stateColors = {
		running: "#4ec9b0",
		stopped: "#6e7681",
		unhealthy: "#f48771",
		unknown: "#cccccc",
	};

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>
	`;

	// Title
	if (options.title) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="20"
				text-anchor="middle"
				fill="${textColor}"
				font-family="Arial, sans-serif"
				font-size="14"
				font-weight="bold">
				${escapeXml(options.title)}
			</text>
		`;
	}

	const services = options.services.slice(0, 6); // Max 6 services

	if (services.length === 0) {
		// No services
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="${CANVAS_SIZE / 2 + 5}"
				text-anchor="middle"
				fill="#6e7681"
				font-family="Arial, sans-serif"
				font-size="12">
				No Services
			</text>
		`;
	} else if (services.length <= 2) {
		// Large display for 1-2 services
		const startY = options.title ? 45 : 35;
		const spacing = 50;

		services.forEach((service, i) => {
			const y = startY + i * spacing;
			const color = stateColors[service.state];
			const truncatedName = service.name.length > 12 ? service.name.substring(0, 9) + "..." : service.name;

			// Status dot
			svg += `<circle cx="30" cy="${y}" r="8" fill="${color}"/>`;

			// Service name
			svg += `
				<text x="50" y="${y + 5}"
					fill="${textColor}"
					font-family="Arial, sans-serif"
					font-size="14">
					${escapeXml(truncatedName)}
				</text>
			`;

			// State text
			svg += `
				<text x="50" y="${y + 20}"
					fill="${color}"
					font-family="Arial, sans-serif"
					font-size="10">
					${escapeXml(service.state)}
				</text>
			`;
		});
	} else {
		// Grid layout for 3-6 services (2 columns, up to 3 rows)
		const startY = options.title ? 45 : 35;
		const cols = 2;
		const cellWidth = 60;
		const cellHeight = 35;
		const startX = (CANVAS_SIZE - cols * cellWidth) / 2 + 10;

		services.forEach((service, i) => {
			const col = i % cols;
			const row = Math.floor(i / cols);
			const x = startX + col * cellWidth;
			const y = startY + row * cellHeight;

			const color = stateColors[service.state];
			const truncatedName = service.name.length > 8 ? service.name.substring(0, 6) + ".." : service.name;

			// Status dot
			svg += `<circle cx="${x}" cy="${y}" r="6" fill="${color}"/>`;

			// Service name
			svg += `
				<text x="${x}" y="${y + 18}"
					text-anchor="middle"
					fill="${textColor}"
					font-family="Arial, sans-serif"
					font-size="10">
					${escapeXml(truncatedName)}
				</text>
			`;
		});
	}

	svg += `</svg>`;

	return toDataURI(svg);
}

/**
 * Generate single service status display
 */
export function generateSingleServiceStatus(options: { name: string; state: ServiceInfo["state"]; uptime?: string }): string {
	const bgColor = "#1e1e1e";
	const textColor = "#ffffff";

	const stateColors = {
		running: "#4ec9b0",
		stopped: "#6e7681",
		unhealthy: "#f48771",
		unknown: "#cccccc",
	};

	const color = stateColors[options.state];
	const truncatedName = options.name.length > 15 ? options.name.substring(0, 12) + "..." : options.name;

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>

			<!-- Large status indicator -->
			<circle cx="${CANVAS_SIZE / 2}" cy="50" r="20" fill="${color}"/>

			<!-- Service name -->
			<text x="${CANVAS_SIZE / 2}" y="85"
				text-anchor="middle"
				fill="${textColor}"
				font-family="Arial, sans-serif"
				font-size="14"
				font-weight="bold">
				${escapeXml(truncatedName)}
			</text>

			<!-- State -->
			<text x="${CANVAS_SIZE / 2}" y="105"
				text-anchor="middle"
				fill="${color}"
				font-family="Arial, sans-serif"
				font-size="13">
				${escapeXml(options.state.toUpperCase())}
			</text>
	`;

	// Uptime if provided
	if (options.uptime) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="125"
				text-anchor="middle"
				fill="#cccccc"
				font-family="Arial, sans-serif"
				font-size="10">
				${escapeXml(options.uptime)}
			</text>
		`;
	}

	svg += `</svg>`;

	return toDataURI(svg);
}
