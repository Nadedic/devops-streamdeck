/**
 * Git branch display SVG generator
 */

import { escapeXml, toDataURI } from "../utils/svg-utils";

const CANVAS_SIZE = 144;

export interface BranchDisplayOptions {
	branch: string;
	modifiedFiles?: number;
	stagedFiles?: number;
	untrackedFiles?: number;
	ahead?: number;
	behind?: number;
}

/**
 * Generate Git branch status display
 */
export function generateBranchDisplay(options: BranchDisplayOptions): string {
	const bgColor = "#1e1e1e";
	const textColor = "#ffffff";
	const branchColor = "#4ec9b0";
	const modifiedColor = "#f48771";
	const stagedColor = "#4ec9b0";
	const untrackedColor = "#cccccc";
	const aheadColor = "#569cd6";
	const behindColor = "#dcdcaa";

	// Truncate long branch names
	const displayBranch = options.branch.length > 15 ? options.branch.substring(0, 12) + "..." : options.branch;

	let svg = `
		<svg width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" xmlns="http://www.w3.org/2000/svg">
			<rect width="${CANVAS_SIZE}" height="${CANVAS_SIZE}" fill="${bgColor}"/>

			<!-- Git branch icon -->
			<path d="M 62 20 L 62 35 M 82 20 L 82 35 M 62 35 Q 62 45, 72 45 L 82 45"
				stroke="${branchColor}"
				stroke-width="3"
				fill="none"
				stroke-linecap="round"/>
			<circle cx="62" cy="20" r="4" fill="${branchColor}"/>
			<circle cx="82" cy="20" r="4" fill="${branchColor}"/>
			<circle cx="82" cy="45" r="4" fill="${branchColor}"/>

			<!-- Branch name -->
			<text x="${CANVAS_SIZE / 2}" y="65"
				text-anchor="middle"
				fill="${textColor}"
				font-family="Arial, sans-serif"
				font-size="14"
				font-weight="bold">
				${escapeXml(displayBranch)}
			</text>
	`;

	// File status indicators (3 columns)
	let y = 85;
	const indicators: Array<{ count: number; color: string; label: string }> = [];

	if (options.modifiedFiles !== undefined && options.modifiedFiles > 0) {
		indicators.push({ count: options.modifiedFiles, color: modifiedColor, label: "M" });
	}
	if (options.stagedFiles !== undefined && options.stagedFiles > 0) {
		indicators.push({ count: options.stagedFiles, color: stagedColor, label: "S" });
	}
	if (options.untrackedFiles !== undefined && options.untrackedFiles > 0) {
		indicators.push({ count: options.untrackedFiles, color: untrackedColor, label: "U" });
	}

	if (indicators.length > 0) {
		const spacing = 40;
		const startX = (CANVAS_SIZE - (indicators.length - 1) * spacing) / 2;

		indicators.forEach((indicator, i) => {
			const x = startX + i * spacing;

			// Dot
			svg += `<circle cx="${x}" cy="${y}" r="6" fill="${indicator.color}"/>`;

			// Count
			svg += `
				<text x="${x + 15}" y="${y + 4}"
					fill="${indicator.color}"
					font-family="Arial, sans-serif"
					font-size="12"
					font-weight="bold">
					${indicator.count}${indicator.label}
				</text>
			`;
		});

		y += 20;
	}

	// Ahead/Behind status
	if ((options.ahead !== undefined && options.ahead > 0) || (options.behind !== undefined && options.behind > 0)) {
		const syncY = y + 10;

		if (options.ahead !== undefined && options.ahead > 0) {
			svg += `
				<!-- Up arrow -->
				<path d="M 55 ${syncY} L 60 ${syncY - 5} L 65 ${syncY}" stroke="${aheadColor}" stroke-width="2" fill="none"/>
				<text x="70" y="${syncY + 4}"
					fill="${aheadColor}"
					font-family="Arial, sans-serif"
					font-size="12"
					font-weight="bold">
					${options.ahead}
				</text>
			`;
		}

		if (options.behind !== undefined && options.behind > 0) {
			const behindX = options.ahead !== undefined && options.ahead > 0 ? 82 : 62;
			svg += `
				<!-- Down arrow -->
				<path d="M ${behindX} ${syncY - 5} L ${behindX + 5} ${syncY} L ${behindX + 10} ${syncY - 5}"
					stroke="${behindColor}" stroke-width="2" fill="none"/>
				<text x="${behindX + 15}" y="${syncY + 4}"
					fill="${behindColor}"
					font-family="Arial, sans-serif"
					font-size="12"
					font-weight="bold">
					${options.behind}
				</text>
			`;
		}
	}

	svg += `</svg>`;

	return toDataURI(svg);
}
