import { confirm } from "@inquirer/prompts";
import logger from "../utils/log.js";
import { configureGit, configureJira } from "./config.js";

export async function init(): Promise<void> {
  logger.info("\n🚀 Welcome to JiraCraft!");
  logger.info("Let's get you set up.\n");

  logger.info("You'll need your JIRA base URL, email, and API token.");
  logger.log(
    "Get your API token at: https://id.atlassian.com/manage-profile/security/api-tokens\n",
  );

  await configureJira();

  const setupGit = await confirm({
    message: "Would you like to configure git projects now?",
    default: false,
  });

  if (setupGit) {
    await configureGit();
  }

  logger.success("\n✓ Setup complete!");
  logger.info("\nNext steps:");
  logger.log("  jc start-work       # Start work on a JIRA ticket");
  logger.log("  jc show              # View your configuration");
  logger.log("  jc config            # Change settings later\n");
}
