import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Config } from "../types";

export class ConfigManager {
  private configPath: string;

  constructor(configPath?: string) {
    this.configPath = configPath ?? path.join(os.homedir(), ".jiracraft", "config.json");
  }

  private async ensureConfigDir(): Promise<void> {
    const configDir = path.dirname(this.configPath);
    try {
      await fs.mkdir(configDir, { recursive: true });
    } catch (error) {
      const code = error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined;
      if (code !== "EEXIST") throw error;
    }
  }

  async load(): Promise<Config> {
    try {
      await this.ensureConfigDir();
      const data = await fs.readFile(this.configPath, "utf8");
      return JSON.parse(data);
    } catch (error) {
      const code = error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined;
      if (code === "ENOENT") {
        return {
          jira: {
            baseUrl: "",
            token: "",
            username: "",
          },
          git: {
            projects: [],
          },
        };
      }
      throw error;
    }
  }

  async save(config: Config): Promise<void> {
    await this.ensureConfigDir();
    await fs.writeFile(this.configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
  }

  async updateSection<K extends keyof Config>(
    section: K,
    values: Partial<Config[K]>,
  ): Promise<Config> {
    const config = await this.load();
    config[section] = { ...config[section], ...values };
    await this.save(config);
    return config;
  }
}

export const configManager = new ConfigManager();
