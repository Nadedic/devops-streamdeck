import { action, Action, KeyDownEvent, SingletonAction, WillAppearEvent, WillDisappearEvent } from "@elgato/streamdeck";
import { getWorkspaceService } from "../../services/workspace-service.js";
import { GitService } from "../../services/git-service.js";
import { generateBranchDisplay } from "../../visualization/branch-display.js";
import { generateNotAvailableSVG, generateErrorSVG } from "../../visualization/status-indicator.js";
import { createLogger } from "../../utils/logger.js";

const logger = createLogger("BranchStatusAction");

/**
 * Git Branch Status Action
 * Displays current branch name with file status indicators
 */
@action({ UUID: "com.devops.git.branchstatus" })
export class BranchStatusAction extends SingletonAction<BranchStatusSettings> {
	private gitService: GitService | null = null;
	private updating = new Map<string, boolean>();

	/**
	 * Action appears on Stream Deck
	 */
	override async onWillAppear(ev: WillAppearEvent<BranchStatusSettings>): Promise<void> {
		const actionId = ev.action.id;
		logger.info(`Branch status action appeared: ${actionId}`);

		try {
			// Get Git service from workspace
			const workspace = getWorkspaceService();
			this.gitService = workspace.getGitService();

			if (!this.gitService) {
				logger.warn("Git service not available");
				await ev.action.setImage(generateNotAvailableSVG("No Git Repo"));
				return;
			}

			// Initial update
			await this.updateDisplay(ev.action);

			// Register for Git change notifications
			this.gitService.onChange(() => {
				logger.debug(`Git changed, updating action ${actionId}`);
				this.updateDisplay(ev.action).catch((error) => {
					logger.error("Failed to update on Git change", error);
				});
			});

			logger.info(`Branch status action initialized: ${actionId}`);
		} catch (error) {
			logger.error("Error in onWillAppear", error);
			await ev.action.setImage(generateErrorSVG("Init Error"));
		}
	}

	/**
	 * Action disappears from Stream Deck
	 */
	override async onWillDisappear(ev: WillDisappearEvent<BranchStatusSettings>): Promise<void> {
		const actionId = ev.action.id;
		logger.info(`Branch status action disappeared: ${actionId}`);

		// Clear updating flag
		this.updating.delete(actionId);
	}

	/**
	 * Key pressed - refresh status
	 */
	override async onKeyDown(ev: KeyDownEvent<BranchStatusSettings>): Promise<void> {
		logger.info("Branch status key pressed");

		try {
			if (!this.gitService) {
				await ev.action.showAlert();
				return;
			}

			// Force fetch to update remote status
			await this.gitService.fetch();
			await ev.action.showOk();

			// Update display
			await this.updateDisplay(ev.action);
		} catch (error) {
			logger.error("Error fetching from remote", error);
			await ev.action.showAlert();
		}
	}

	/**
	 * Update the display with current Git status
	 */
	private async updateDisplay(action: Action<BranchStatusSettings>): Promise<void> {
		const actionId = action.id;

		// Prevent concurrent updates
		if (this.updating.get(actionId)) {
			logger.debug(`Already updating action ${actionId}, skipping`);
			return;
		}

		this.updating.set(actionId, true);

		try {
			if (!this.gitService) {
				await action.setImage(generateNotAvailableSVG("No Git Repo"));
				return;
			}

			// Get Git data
			const [branch, status, remoteStatus] = await Promise.all([
				this.gitService.getCurrentBranch(),
				this.gitService.getStatus(),
				this.gitService.getRemoteStatus(),
			]);

			// Generate visualization
			const svg = generateBranchDisplay({
				branch,
				modifiedFiles: status.modified.length,
				stagedFiles: status.staged.length,
				untrackedFiles: status.untracked.length,
				ahead: remoteStatus.ahead,
				behind: remoteStatus.behind,
			});

			// Update Stream Deck key
			await action.setImage(svg);
			await action.setTitle(""); // Clear title, we show everything in SVG

			logger.debug(`Updated branch status: ${branch}`);
		} catch (error) {
			logger.error("Failed to update branch status", error);
			await action.setImage(generateErrorSVG("Update Error"));
		} finally {
			this.updating.set(actionId, false);
		}
	}
}

/**
 * Settings for branch status action
 */
type BranchStatusSettings = {
	// Future: Could add custom workspace path override
};
