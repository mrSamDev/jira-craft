#!/usr/bin/env node
import { ExitPromptError } from "@inquirer/core";
import { select } from "@inquirer/prompts";
import { Command } from "commander";
import { commit } from "./commands/commit.js";
import {
  configMenu,
  configureCommit,
  configureGit,
  configureJira,
} from "./commands/config.js";
import { init } from "./commands/init.js";
import { showConfig } from "./commands/show.js";
import { startWork } from "./programs/start-work.js";
import type { StartWorkOptions } from "./types/index.js";
import logger from "./utils/log.js";

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

const program = new Command();

program
  .name("jiracraft")
  .description("JIRA ticket to Git branch creation CLI")
  .version(process.env.JC_VERSION || "dev");

program.action(async () => {
  while (true) {
    try {
      const action = await select({
        message: "What would you like to do?",
        choices: [
          { name: "Start work on a JIRA ticket", value: "start-work" },
          { name: "Validate commit with AI", value: "commit" },
          { name: "Configure settings", value: "config" },
          { name: "Show current configuration", value: "show" },
          { name: "Exit", value: "exit" },
        ],
      });

      if (action === "exit") {
        logger.log("Goodbye! 👋");
        process.exit(0);
      }

      switch (action) {
        case "start-work":
          await startWork();
          break;
        case "commit":
          await commit();
          break;
        case "config":
          await configMenu();
          break;
        case "show":
          await showConfig();
          break;
      }
    } catch (e) {
      if (e instanceof ExitPromptError) {
        logger.log("");
        process.exit(0);
      }
      logger.error(errorMessage(e));
    }
  }
});

program
  .command("init")
  .description("First-time setup wizard")
  .action(async () => {
    try {
      await init();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      logger.error(errorMessage(e));
      process.exit(1);
    }
  });

program
  .command("start-work [ticketId]")
  .description("Start work on a JIRA ticket")
  .option(
    "--type <type>",
    "Override branch type (feature, bugfix, task, hotfix, improvement)",
  )
  .option("--title <title>", "Override ticket title")
  .option("--dry-run", "Preview branch name without creating it")
  .action(async (ticketId: string, options: StartWorkOptions) => {
    try {
      await startWork(ticketId, options);
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      logger.error(errorMessage(e));
      process.exit(1);
    }
  });

program
  .command("commit")
  .description("Validate staged changes against JIRA requirements using AI")
  .action(async () => {
    try {
      await commit();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      logger.error(errorMessage(e));
      process.exit(1);
    }
  });

const configCmd = program
  .command("config")
  .description("Configure settings")
  .action(async () => {
    try {
      await configMenu();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      throw e;
    }
  });

configCmd
  .command("jira")
  .description("Configure JIRA credentials")
  .action(async () => {
    try {
      await configureJira();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      throw e;
    }
  });

configCmd
  .command("git")
  .description("Configure git projects")
  .action(async () => {
    try {
      await configureGit();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      throw e;
    }
  });

configCmd
  .command("commit")
  .description("Configure AI harness for commit validation")
  .action(async () => {
    try {
      await configureCommit();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      throw e;
    }
  });

program
  .command("show")
  .description("Show current configuration")
  .action(async () => {
    try {
      await showConfig();
    } catch (e) {
      if (e instanceof ExitPromptError) process.exit(0);
      throw e;
    }
  });

program.parse();
