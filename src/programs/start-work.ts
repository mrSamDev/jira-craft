import { styleText } from "node:util";
import {
  confirm as realConfirm,
  input as realInput,
  select as realSelect,
} from "@inquirer/prompts";
import { BranchExistsError } from "../services/errors.js";
import { GitService } from "../services/git-service.js";
import { JiraService } from "../services/jira-service.js";
import type { Config, Project, StartWorkOptions } from "../types/index.js";
import { BRANCH_TYPES, resolveBranchType, validateBranchType } from "../utils/branch-types.js";
import { configManager } from "../utils/config.js";
import logger from "../utils/log.js";

type ConfirmFn = (cfg: { message: string; default?: boolean }) => Promise<boolean>;
type InputFn = (cfg: {
  message: string;
  default?: string;
  validate?: (v: string) => boolean | string;
}) => Promise<string>;
type SelectFn = <T>(cfg: {
  message: string;
  choices: { name: string; value: T }[];
  default?: T;
}) => Promise<T>;

export interface StartWorkDeps {
  gitService?: GitService;
  jiraService?: JiraService;
  config?: Config;
  confirm?: ConfirmFn;
  input?: InputFn;
  select?: SelectFn;
}

export async function selectProject(projects: Project[], selectFn: SelectFn = realSelect) {
  if (projects.length === 0) return null;
  if (projects.length === 1) return projects[0];

  return await selectFn({
    message: "Select project:",
    choices: projects.map((p) => ({
      name: `${p.prefix || "Default"} (${p.branchNameStyle})`,
      value: p,
    })),
  });
}

async function gatherOverrides(
  initial: { branchType: string; title: string },
  options: StartWorkOptions,
  confirmFn: ConfirmFn,
  inputFn: InputFn,
  selectFn: SelectFn,
): Promise<{ branchType: string; title: string }> {
  const confirmed = await confirmFn({
    message: "Use these details for branch creation?",
    default: true,
  });
  if (confirmed) return initial;

  const title = await inputFn({
    message: "Enter ticket title:",
    default: initial.title,
    validate: (v) => v.trim() !== "" || "Title is required",
  });

  const branchType = options.type
    ? initial.branchType
    : await selectFn<string>({
        message: "Select branch type:",
        choices: Object.entries(BRANCH_TYPES).map(([name, value]) => ({ name, value })),
        default: initial.branchType,
      });

  return { branchType, title };
}

async function createOrCheckoutBranch(
  gitService: GitService,
  branchName: string,
  confirmFn: ConfirmFn = realConfirm,
): Promise<void> {
  try {
    await gitService.createAndCheckoutBranch(branchName);
    logger.success(`\n✓ Created and checked out branch: ${styleText("bold", branchName)}`);
    return;
  } catch (e) {
    if (!(e instanceof BranchExistsError)) throw e;
  }

  const checkout = await confirmFn({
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
  deps: StartWorkDeps = {},
): Promise<string | undefined> {
  const gitService = deps.gitService ?? new GitService();
  const confirmFn = deps.confirm ?? realConfirm;
  const inputFn = deps.input ?? realInput;
  const selectFn = deps.select ?? realSelect;

  if (!(await gitService.isGitRepository())) {
    throw new Error("Please run this command from within a git repository");
  }

  if (!ticketId) {
    ticketId = await inputFn({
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

  const config = deps.config ?? (await configManager.load());
  const project = await selectProject(config.git?.projects || [], selectFn);
  const jiraService = deps.jiraService ?? (await JiraService.initialize());

  logger.info("\nFetching JIRA issue details...");
  const issue = await jiraService.getIssue(ticketId);

  const initial = {
    branchType: resolveBranchType(
      issue.issueType,
      options.type,
      gitService.toUrlFriendly.bind(gitService),
    ),
    title: options.title || issue.title,
  };

  logger.info("\nJIRA Issue Details:");
  logger.log(`Title    : ${issue.title}`);
  logger.log(`Type     : ${issue.issueType}`);
  logger.log(`Priority : ${issue.priority}`);

  const { branchType, title } = options.dryRun
    ? initial
    : await gatherOverrides(initial, options, confirmFn, inputFn, selectFn);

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

  await createOrCheckoutBranch(gitService, branchName, confirmFn);

  logger.info("\nNext steps:");
  logger.log("1. Start making your changes");
  logger.log(`2. Push: ${styleText("cyan", `git push -u origin ${branchName}`)}`);
  logger.log(`3. Create a pull request when ready\n`);
}
