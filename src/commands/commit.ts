import { styleText } from "node:util";
import { adfToText } from "../utils/adf.js";
import { extractJiraId } from "../utils/branch-parse.js";
import { GitService } from "../services/git-service.js";
import { HarnessService } from "../services/harness-service.js";
import { JiraService } from "../services/jira-service.js";
import { configManager } from "../utils/config.js";
import logger from "../utils/log.js";

export interface CommitDeps {
  gitService?: GitService;
  jiraService?: JiraService;
  harnessService?: HarnessService;
}

/**
 * Build a validation prompt from Jira issue details and git diff.
 */
export function buildValidationPrompt(
  issue: { title: string; description: string },
  diff: string,
): string {
  const diffSection = diff
    ? `\n\nChanged files (git diff):\n\`\`\`diff\n${diff}\n\`\`\``
    : "\n\nNo staged changes found. Run `git add` to stage your changes first.";

  return [
    "You are reviewing a code change against Jira requirements.",
    "",
    `Jira ticket: "${issue.title}"`,
    "Requirements:",
    issue.description || "(No description provided in Jira)",
    diffSection,
    "",
    "Validate whether the changes address all requirements.",
    "List any requirements not met. If all are met, end with: ALL REQUIREMENTS MET",
  ].join("\n");
}

export async function commit(
  deps: CommitDeps = {},
): Promise<void> {
  const gitService = deps.gitService ?? new GitService();
  const harnessService = deps.harnessService ?? new HarnessService();

  if (!(await gitService.isGitRepository())) {
    throw new Error("Please run this command from within a git repository");
  }

  const branch = await gitService.getCurrentBranch();
  const jiraId = extractJiraId(branch);

  if (!jiraId) {
    throw new Error(
      `Could not find a JIRA ticket ID in branch name "${branch}". ` +
        'Branch names should include a JIRA ID like "DC-123".',
    );
  }

  logger.info(`Found JIRA ticket: ${styleText("bold", jiraId)}`);

  const config = await configManager.load();
  const harnessCommand = config.commit?.harnessCommand;

  if (!harnessCommand) {
    throw new Error(
      'No AI harness configured. Run "jc config commit" to set your harness command, ' +
        'e.g. `claude -p "{prompt}"`.',
    );
  }

  const jiraService = deps.jiraService ?? (await JiraService.initialize());

  logger.info("Fetching JIRA issue details...");
  const issue = await jiraService.getIssue(jiraId);

  const description = adfToText(issue.descriptionRaw);

  logger.log(`\n${styleText("bold", issue.title)}`);
  if (description) {
    logger.log(`${styleText("dim", "Requirements:")}\n${description}\n`);
  } else {
    logger.log("(No description in Jira)\n");
  }

  logger.info("Getting staged changes...");
  const diff = await gitService.getDiff(true);

  if (!diff) {
    logger.info("No staged changes found. Run `git add` to stage your changes first.\n");
    return;
  }

  logger.info("Running AI validation...\n");
  const prompt = buildValidationPrompt(
    { title: issue.title, description },
    diff,
  );

  const result = await harnessService.run(harnessCommand, prompt);

  logger.log(styleText("cyan", result));
  logger.log("");
}
