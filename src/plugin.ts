import streamDeck from "@elgato/streamdeck";

// Import actions
import { BranchStatusAction } from "./actions/git/branch-status-action.js";

// Set logging level (TRACE=0, DEBUG=1, INFO=2, WARN=3, ERROR=4)
streamDeck.logger.setLevel(2);

// Register actions
streamDeck.actions.registerAction(new BranchStatusAction());

// Log plugin startup
streamDeck.logger.info("DevOps Tools plugin starting...");

// Connect to Stream Deck
streamDeck.connect();

// Log when connected
streamDeck.on("connected", () => {
	streamDeck.logger.info("DevOps Tools plugin connected to Stream Deck");
});

// Handle errors
process.on("uncaughtException", (error) => {
	streamDeck.logger.error("Uncaught exception", error);
});

process.on("unhandledRejection", (reason) => {
	streamDeck.logger.error("Unhandled rejection", reason);
});
