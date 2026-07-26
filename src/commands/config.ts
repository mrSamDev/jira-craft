import { input, password, select } from "@inquirer/prompts";
import type { Project } from "../types/index.js";
import { BranchNameStyle } from "../types/index.js";
import { configManager } from "../utils/config.js";
import logger from "../utils/log.js";

/** inquirer validate callback: reject empty/whitespace, accept anything else. */
export function required(message: string) {
  return (value: string) => (value.trim() !== "" ? true : message);
}

export async function configureJira(): Promise<void> {
  const baseUrl = await input({
    message: "Enter your JIRA base URL:",
    default: "https://your-domain.atlassian.net",
    validate: required("JIRA base URL is required"),
  });

  const username = await input({
    message: "Enter your JIRA username (email):",
    validate: required("JIRA username is required"),
  });

  const token = await password({
    message: "Enter your JIRA API token:",
    validate: required("JIRA API token is required"),
  });

  await configManager.updateSection("jira", { baseUrl, username, token });
  logger.success("JIRA configuration updated!");
}

export async function configureGit(): Promise<void> {
  const config = await configManager.load();
  const projects: Project[] = config.git?.projects || [];

  while (true) {
    logger.info("\nCurrent Projects:");
    if (projects.length === 0) {
      logger.log("No projects configured");
    } else {
      projects.forEach((project, index) => {
        logger.log(
          `${index + 1}. ${project.prefix || "No prefix"} (${project.branchNameStyle || "Default"})`,
        );
      });
    }

    const action = await select({
      message: "Project configuration:",
      choices: [
        { name: "Add new project", value: "add" },
        { name: "Remove project", value: "remove", disabled: projects.length === 0 },
        { name: "Done", value: "done" },
      ],
    });

    if (action === "done") break;
    if (action === "add") await addProject(projects);
    if (action === "remove") await removeProject(projects);
  }

  await configManager.updateSection("git", { projects });
  logger.success("Git projects updated!");
}

async function addProject(projects: Project[]): Promise<void> {
  logger.info("\nBranch name style examples:");
  logger.log("1. prefix/issue-type/ticket-id-title");
  logger.log("   Example: feat/feature/DC-123-add-new-feature");
  logger.log("\n2. prefix/issue-type/ticket-id/title");
  logger.log("   Example: feat/feature/DC-123/add-new-feature");
  logger.log("\n3. issue-type/ticket-id/title");
  logger.log("   Example: feature/DC-123/add-new-feature\n");

  const prefix = await input({
    message: "Enter project prefix (e.g., feat, fix):",
    default: "feat",
  });

  const branchNameStyle = await select({
    message: "Select branch name style:",
    choices: [
      { name: "Style 1: With prefix and hyphen", value: BranchNameStyle.PREFIX_TYPE_TICKET_TITLE },
      {
        name: "Style 2: With prefix and slash",
        value: BranchNameStyle.PREFIX_TYPE_TICKET_SLASH_TITLE,
      },
      { name: "Style 3: Without prefix", value: BranchNameStyle.TYPE_TICKET_TITLE },
    ],
  });

  projects.push({ prefix, branchNameStyle });
  logger.success("Project added!");
}

async function removeProject(projects: Project[]): Promise<void> {
  const index = await select({
    message: "Select project to remove:",
    choices: projects.map((project, i) => ({
      name: `${project.prefix || "No prefix"} (${project.branchNameStyle || "Default"})`,
      value: i,
    })),
  });

  projects.splice(index, 1);
  logger.success("Project removed!");
}

export async function configureCommit(): Promise<void> {
  const config = await configManager.load();

  const harnessCommand = await input({
    message: "Enter AI harness command template (use {prompt} as placeholder):",
    default: config.commit?.harnessCommand || 'claude -p "{prompt}"',
    validate: (v) =>
      v.includes("{prompt}") || 'Command template must include "{prompt}" placeholder',
  });

  await configManager.updateSection("commit", { harnessCommand });
  logger.success("Commit validation configuration updated!");
}

export async function configMenu(): Promise<void> {
  const section = await select({
    message: "What would you like to configure?",
    choices: [
      { name: "JIRA Settings", value: "jira" },
      { name: "Git Projects", value: "git" },
      { name: "AI Harness (commit validation)", value: "commit" },
      { name: "Back", value: "back" },
    ],
  });

  switch (section) {
    case "jira":
      await configureJira();
      break;
    case "git":
      await configureGit();
      break;
    case "commit":
      await configureCommit();
      break;
  }
}
