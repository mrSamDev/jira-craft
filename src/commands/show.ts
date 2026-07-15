import { configManager } from "../utils/config.js";
import logger from "../utils/log.js";

function createTable(headers: string[], rows: string[][]): string {
  const widths = headers.map((header, index) => {
    const values = [header, ...rows.map((row) => row[index] || "")];
    return Math.max(...values.map((val) => val.length));
  });

  const separator = widths.map((w) => "─".repeat(w)).join("─┼─");
  const formatRow = (row: string[]) => row.map((cell, i) => cell.padEnd(widths[i])).join(" │ ");

  return [formatRow(headers), separator, ...rows.map(formatRow)].join("\n");
}

export async function showConfig(): Promise<void> {
  const config = await configManager.load();

  logger.info("\n📋 Current Configuration\n");

  logger.info("🔑 JIRA Settings");
  logger.info("──────────────");
  logger.log(`Base URL  : ${config.jira.baseUrl || "Not configured"}`);
  logger.log(`Username  : ${config.jira.username || "Not configured"}`);
  logger.log(`API Token : ${config.jira.token ? "********" : "Not configured"}\n`);

  logger.info("🌿 Git Projects");
  logger.info("────────────");
  if (!config.git?.projects?.length) {
    logger.log("No projects configured\n");
    return;
  }

  const rows = config.git.projects.map((project, index) => [
    (index + 1).toString(),
    project.prefix || "N/A",
    project.branchNameStyle || "Default",
  ]);

  logger.log(createTable(["#", "Prefix", "Branch Style"], rows));
  logger.log("");
}
