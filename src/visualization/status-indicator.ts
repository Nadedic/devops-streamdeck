/**
 * Status indicator SVG generator
 * Creates colored status badges for Stream Deck keys
 */

import { escapeXml, toDataURI } from "../utils/svg-utils";

const CANVAS_SIZE = 144;

export type StatusColor = "green" | "yellow" | "red" | "blue" | "gray";

export interface StatusIndicatorOptions {
	status: StatusColor;
	icon?: string; // SVG path data
	title?: string;
	subtitle?: string;
	badge?: string; // Small badge text (e.g., "3")
}

/**
 * Get hex color for status
 */
function getStatusColor(status: StatusColor): string {
	const colors: Record<StatusColor, string> = {
		green: "#4ec9b0",
		yellow: "#dcdcaa",
		red: "#f48771",
		blue: "#569cd6",
		gray: "#6e7681",
	};
	return colors[status];
}

/**
 * Generate a simple status indicator SVG
 */
export function generateStatusIndicator(options: StatusIndicatorOptions): string {
	const color = getStatusColor(options.status);
	const bgColor = "#1e1e1e";

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<!-- Background -->
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>
	`;

	// Status dot in top right corner
	svg += `
		<circle cx="${CANVAS_SIZE - 15}" cy="15" r="8" fill="${color}"/>
	`;

	// Icon if provided
	if (options.icon) {
		svg += `
			<g transform="translate(${CANVAS_SIZE / 2}, 40)">
				<path d="${options.icon}" fill="${color}" transform="translate(-12, -12)"/>
			</g>
		`;
	}

	// Title text
	if (options.title) {
		const titleY = options.subtitle ? 70 : 75;
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="${titleY}"
				text-anchor="middle"
				fill="#ffffff"
				font-family="Arial, sans-serif"
				font-size="16"
				font-weight="bold">
				${escapeXml(options.title)}
			</text>
		`;
	}

	// Subtitle text
	if (options.subtitle) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="90"
				text-anchor="middle"
				fill="#cccccc"
				font-family="Arial, sans-serif"
				font-size="12">
				${escapeXml(options.subtitle)}
			</text>
		`;
	}

	// Badge (small counter)
	if (options.badge) {
		const badgeX = CANVAS_SIZE / 2;
		const badgeY = options.subtitle ? 110 : 100;

		svg += `
			<circle cx="${badgeX}" cy="${badgeY}" r="16" fill="${color}"/>
			<text x="${badgeX}" y="${badgeY + 5}"
				text-anchor="middle"
				fill="#ffffff"
				font-family="Arial, sans-serif"
				font-size="14"
				font-weight="bold">
				${escapeXml(options.badge)}
			</text>
		`;
	}

	svg += `</svg>`;

	return toDataURI(svg);
}

/**
 * Generate a "not available" placeholder SVG
 */
export function generateNotAvailableSVG(message: string = "Not Available"): string {
	const svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="#1e1e1e"/>

			<!-- X icon -->
			<line x1="50" y1="50" x2="94" y2="94" stroke="#6e7681" stroke-width="3"/>
			<line x1="94" y1="50" x2="50" y2="94" stroke="#6e7681" stroke-width="3"/>

			<text x="${CANVAS_SIZE / 2}" y="115"
				text-anchor="middle"
				fill="#6e7681"
				font-family="Arial, sans-serif"
				font-size="12">
				${escapeXml(message)}
			</text>
		</svg>
	`;

	return toDataURI(svg);
}

/**
 * Generate an error SVG
 */
export function generateErrorSVG(message: string = "Error"): string {
	const svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="#1e1e1e"/>

			<!-- Warning triangle -->
			<path d="M 72 40 L 100 90 L 44 90 Z" fill="#f48771" stroke="#f48771" stroke-width="2"/>
			<text x="72" y="83"
				text-anchor="middle"
				fill="#1e1e1e"
				font-family="Arial, sans-serif"
				font-size="24"
				font-weight="bold">!</text>

			<text x="${CANVAS_SIZE / 2}" y="115"
				text-anchor="middle"
				fill="#f48771"
				font-family="Arial, sans-serif"
				font-size="11">
				${escapeXml(message)}
			</text>
		</svg>
	`;

	return toDataURI(svg);
}

/**
 * Generate a loading/progress SVG
 */
export function generateLoadingSVG(message: string = "Loading..."): string {
	const svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="#1e1e1e"/>

			<!-- Spinner circle -->
			<circle cx="${CANVAS_SIZE / 2}" cy="60" r="20"
				fill="none"
				stroke="#569cd6"
				stroke-width="3"
				stroke-dasharray="31.4 31.4"
				stroke-linecap="round">
				<animateTransform
					attributeName="transform"
					type="rotate"
					from="0 ${CANVAS_SIZE / 2} 60"
					to="360 ${CANVAS_SIZE / 2} 60"
					dur="1s"
					repeatCount="indefinite"/>
			</circle>

			<text x="${CANVAS_SIZE / 2}" y="110"
				text-anchor="middle"
				fill="#569cd6"
				font-family="Arial, sans-serif"
				font-size="12">
				${escapeXml(message)}
			</text>
		</svg>
	`;

	return toDataURI(svg);
}
