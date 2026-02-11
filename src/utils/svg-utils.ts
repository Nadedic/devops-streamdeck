/**
 * SVG utility functions for Stream Deck visualization
 */

/**
 * Escape XML special characters to prevent invalid SVG
 */
export function escapeXml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/**
 * Convert SVG string to base64 data URI for Stream Deck display
 */
export function toDataURI(svg: string): string {
	const cleaned = svg.replace(/\s+/g, " ").trim();
	return `data:image/svg+xml;base64,${Buffer.from(cleaned).toString("base64")}`;
}
