import streamDeck from "@elgato/streamdeck";

/**
 * Logging utility wrapper for Stream Deck logger
 */
export class Logger {
	private prefix: string;

	constructor(prefix: string) {
		this.prefix = prefix;
	}

	trace(message: string, ...args: any[]): void {
		streamDeck.logger.trace(`[${this.prefix}] ${message}`, ...args);
	}

	debug(message: string, ...args: any[]): void {
		streamDeck.logger.debug(`[${this.prefix}] ${message}`, ...args);
	}

	info(message: string, ...args: any[]): void {
		streamDeck.logger.info(`[${this.prefix}] ${message}`, ...args);
	}

	warn(message: string, ...args: any[]): void {
		streamDeck.logger.warn(`[${this.prefix}] ${message}`, ...args);
	}

	error(message: string, error?: Error | any): void {
		if (error instanceof Error) {
			streamDeck.logger.error(`[${this.prefix}] ${message}: ${error.message}`, error.stack);
		} else if (error) {
			streamDeck.logger.error(`[${this.prefix}] ${message}:`, error);
		} else {
			streamDeck.logger.error(`[${this.prefix}] ${message}`);
		}
	}
}

/**
 * Create a logger with a specific prefix
 */
export function createLogger(prefix: string): Logger {
	return new Logger(prefix);
}
