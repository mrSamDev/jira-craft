#!/usr/bin/env node
import { Command } from "commander";
import { select } from "@inquirer/prompts";
import { configureJira, configureGit, configMenu } from "./commands/config.js";
import { showConfig } from "./commands/show.js";
import { init } from "./commands/init.js";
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
    const action = await select({
      message: "What would you like to do?",
      choices: [
        { name: "Start work on a JIRA ticket", value: "start-work" },
        { name: "Configure settings", value: "config" },
        { name: "Show current configuration", value: "show" },
        { name: "Exit", value: "exit" },
      ],
    });

    if (action === "exit") {
      logger.log("Goodbye! 👋");
      process.exit(0);
    }

    try {
      switch (action) {
        case "start-work":
          await startWork();
          break;
        case "config":
          await configMenu();
          break;
        case "show":
          await showConfig();
          break;
      }
    } catch (e) {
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
      logger.error(errorMessage(e));
      process.exit(1);
    }
  });

program
  .command("start-work [ticketId]")
  .description("Start work on a JIRA ticket")
  .option("--type <type>", "Override branch type (feature, bugfix, task, hotfix, improvement)")
  .option("--title <title>", "Override ticket title")
  .option("--dry-run", "Preview branch name without creating it")
  .action(async (ticketId: string, options: StartWorkOptions) => {
    try {
      await startWork(ticketId, options);
    } catch (e) {
      logger.error(errorMessage(e));
      process.exit(1);
    }
  });

const configCmd = program
  .command("config")
  .description("Configure settings")
  .action(configMenu);

configCmd
  .command("jira")
  .description("Configure JIRA credentials")
  .action(configureJira);

configCmd
  .command("git")
  .description("Configure git projects")
  .action(configureGit);

program
  .command("show")
  .description("Show current configuration")
  .action(showConfig);

program.parse();