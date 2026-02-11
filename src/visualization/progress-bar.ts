/**
 * Progress bar SVG generator
 */

import { escapeXml, toDataURI } from "../utils/svg-utils";

const CANVAS_SIZE = 144;

export interface ProgressBarOptions {
	percent: number; // 0-100
	title?: string;
	subtitle?: string;
	color?: "green" | "blue" | "yellow" | "red";
	showPercentage?: boolean;
}

/**
 * Generate a progress bar SVG
 */
export function generateProgressBar(options: ProgressBarOptions): string {
	const bgColor = "#1e1e1e";
	const textColor = "#ffffff";

	// Color selection
	const colors = {
		green: "#4ec9b0",
		blue: "#569cd6",
		yellow: "#dcdcaa",
		red: "#f48771",
	};
	const barColor = colors[options.color || "blue"];

	// Clamp percentage
	const percent = Math.max(0, Math.min(100, options.percent));

	// Progress bar dimensions
	const barWidth = 100;
	const barHeight = 12;
	const barX = (CANVAS_SIZE - barWidth) / 2;
	const barY = 70;
	const filledWidth = (barWidth * percent) / 100;

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>
	`;

	// Title
	if (options.title) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="40"
				text-anchor="middle"
				fill="${textColor}"
				font-family="Arial, sans-serif"
				font-size="16"
				font-weight="bold">
				${escapeXml(options.title)}
			</text>
		`;
	}

	// Subtitle
	if (options.subtitle) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="58"
				text-anchor="middle"
				fill="#cccccc"
				font-family="Arial, sans-serif"
				font-size="11">
				${escapeXml(options.subtitle)}
			</text>
		`;
	}

	// Progress bar background
	svg += `
		<rect x="${barX}" y="${barY}"
			width="${barWidth}" height="${barHeight}"
			rx="6"
			fill="#2d2d2d"
			stroke="#3e3e3e"
			stroke-width="1"/>
	`;

	// Progress bar fill
	if (filledWidth > 0) {
		svg += `
			<rect x="${barX}" y="${barY}"
				width="${filledWidth}" height="${barHeight}"
				rx="6"
				fill="${barColor}"/>
		`;
	}

	// Percentage text
	if (options.showPercentage !== false) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="105"
				text-anchor="middle"
				fill="${barColor}"
				font-family="Arial, sans-serif"
				font-size="20"
				font-weight="bold">
				${Math.round(percent)}%
			</text>
		`;
	}

	svg += `</svg>`;

	return toDataURI(svg);
}

/**
 * Generate a spinner/loading SVG
 */
export function generateSpinner(title?: string): string {
	const bgColor = "#1e1e1e";
	const spinnerColor = "#569cd6";

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>

			<!-- Spinner -->
			<circle cx="${CANVAS_SIZE / 2}" cy="60" r="18"
				fill="none"
				stroke="${spinnerColor}"
				stroke-width="3"
				stroke-dasharray="28 28"
				stroke-linecap="round">
				<animateTransform
					attributeName="transform"
					type="rotate"
					from="0 ${CANVAS_SIZE / 2} 60"
					to="360 ${CANVAS_SIZE / 2} 60"
					dur="1s"
					repeatCount="indefinite"/>
			</circle>
	`;

	if (title) {
		svg += `
			<text x="${CANVAS_SIZE / 2}" y="110"
				text-anchor="middle"
				fill="${spinnerColor}"
				font-family="Arial, sans-serif"
				font-size="13">
				${escapeXml(title)}
			</text>
		`;
	}

	svg += `</svg>`;

	return toDataURI(svg);
}
