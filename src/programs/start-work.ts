import { styleText } from "node:util";
import { confirm, input, select } from "@inquirer/prompts";
import { GitService } from "../services/git-service.js";
import { JiraService } from "../services/jira-service.js";
import type { Project, StartWorkOptions } from "../types/index.js";
import { BRANCH_TYPES, resolveBranchType, validateBranchType } from "../utils/branch-types.js";
import { configManager } from "../utils/config.js";
import logger from "../utils/log.js";

export async function selectProject(projects: Project[]) {
  if (projects.length === 0) return null;
  if (projects.length === 1) return projects[0];

  return await select({
    message: "Select project:",
    choices: projects.map((p) => ({
      name: `${p.prefix || "Default"} (${p.branchNameStyle})`,
      value: p,
    })),
  });
}

async function createOrCheckoutBranch(gitService: GitService, branchName: string): Promise<void> {
  try {
    await gitService.createAndCheckoutBranch(branchName);
    logger.success(`\n✓ Created and checked out branch: ${styleText("bold", branchName)}`);
    return;
  } catch (e) {
    if (!(e instanceof Error) || !e.message.includes("already exists")) throw e;
  }

  const checkout = await confirm({
    message: `Branch '${branchName}' already exists. Checkout existing branch?`,
    default: true,
  });

  if (!checkout) {
    logger.info("Branch not created. Override the title with --title to use a different name.\n");
    return;
  }

  await gitService.checkoutBranch(branchName);
  logger.success(`\n✓ Switched to existing branch: ${styleText("bold", branchName)}`);
}

export async function startWork(
  ticketId?: string,
  options: StartWorkOptions = {},
): Promise<string | undefined> {
  const gitService = new GitService();

  if (!(await gitService.isGitRepository())) {
    throw new Error("Please run this command from within a git repository");
  }

  if (!ticketId) {
    ticketId = await input({
      message: "Enter JIRA ticket ID:",
      validate: (v) => v.trim() !== "" || "JIRA ID is required",
    });
  }

  // Skip JIRA entirely when all overrides provided with dry-run
  if (options.dryRun && options.type && options.title) {
    const name = gitService.formatBranchName({
      type: validateBranchType(options.type),
      ticketId,
      title: options.title,
    });
    logger.info(`\nBranch name: ${styleText("bold", name)}`);
    logger.info("(dry-run: no branch created)\n");
    return name;
  }

  const config = await configManager.load();
  const project = await selectProject(config.git?.projects || []);
  const jiraService = await JiraService.initialize();

  logger.info("\nFetching JIRA issue details...");
  const issue = await jiraService.getIssue(ticketId);

  let branchType = resolveBranchType(
    issue.issueType,
    options.type,
    gitService.toUrlFriendly.bind(gitService),
  );
  let title = options.title || issue.title;

  logger.info("\nJIRA Issue Details:");
  logger.log(`Title    : ${issue.title}`);
  logger.log(`Type     : ${issue.issueType}`);
  logger.log(`Priority : ${issue.priority}`);

  if (!options.dryRun) {
    const confirmed = await confirm({
      message: "Use these details for branch creation?",
      default: true,
    });

    if (!confirmed) {
      title = await input({
        message: "Enter ticket title:",
        default: title,
        validate: (v) => v.trim() !== "" || "Title is required",
      });

      if (!options.type) {
        branchType = await select<string>({
          message: "Select branch type:",
          choices: Object.entries(BRANCH_TYPES).map(([name, value]) => ({ name, value })),
          default: branchType,
        });
      }
    }
  }

  const branchName = gitService.formatBranchName({
    prefix: project?.prefix,
    type: branchType,
    ticketId,
    title,
    style: project?.branchNameStyle,
  });

  if (options.dryRun) {
    logger.info(`\nBranch name: ${styleText("bold", branchName)}`);
    logger.info("(dry-run: no branch created)\n");
    return branchName;
  }

  await createOrCheckoutBranch(gitService, branchName);

  logger.info("\nNext steps:");
  logger.log("1. Start making your changes");
  logger.log(`2. Push: ${styleText("cyan", `git push -u origin ${branchName}`)}`);
  logger.log(`3. Create a pull request when ready\n`);
}
