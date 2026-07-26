import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { BranchNameStyle } from "../types/index.js";
import { BranchExistsError } from "./errors.js";

const execAsync = promisify(execFile);

export class GitService {
  private readonly cwd: string;

  constructor(cwd: string = process.cwd()) {
    this.cwd = cwd;
  }

  async isGitRepository(): Promise<boolean> {
    try {
      await execAsync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: this.cwd });
      return true;
    } catch {
      return false;
    }
  }

  async branchExists(branchName: string): Promise<boolean> {
    try {
      await execAsync("git", ["rev-parse", "--verify", `refs/heads/${branchName}`], {
        cwd: this.cwd,
      });
      return true;
    } catch {
      return false;
    }
  }

  async checkoutBranch(branchName: string): Promise<void> {
    try {
      await execAsync("git", ["checkout", branchName], { cwd: this.cwd });
    } catch (error) {
      throw new Error(
        `Failed to checkout branch: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async createAndCheckoutBranch(branchName: string): Promise<void> {
    if (!(await this.isGitRepository())) {
      throw new Error(
        "Not a git repository. Please run this command from within a git repository.",
      );
    }

    if (await this.branchExists(branchName)) {
      throw new BranchExistsError(branchName);
    }

    try {
      await execAsync("git", ["checkout", "-b", branchName], { cwd: this.cwd });
    } catch (error) {
      throw new Error(
        `Failed to create branch: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  formatBranchName(params: {
    prefix?: string;
    type: string;
    ticketId: string;
    title: string;
    style?: BranchNameStyle;
  }): string {
    const { prefix, type, ticketId, title, style = BranchNameStyle.TYPE_TICKET_TITLE } = params;

    const formattedTitle = title
      .toLowerCase()
      .replace(/[^a-z0-9-\s]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

    switch (style) {
      case BranchNameStyle.PREFIX_TYPE_TICKET_TITLE:
        return prefix
          ? `${prefix}/${type}/${ticketId}-${formattedTitle}`
          : `${type}/${ticketId}-${formattedTitle}`;

      case BranchNameStyle.PREFIX_TYPE_TICKET_SLASH_TITLE:
        return prefix
          ? `${prefix}/${type}/${ticketId}/${formattedTitle}`
          : `${type}/${ticketId}/${formattedTitle}`;
      default:
        return `${type}/${ticketId}/${formattedTitle}`;
    }
  }

  async getCurrentBranch(): Promise<string> {
    try {
      const { stdout } = await execAsync("git", ["branch", "--show-current"], { cwd: this.cwd });
      return stdout.trim();
    } catch (error) {
      throw new Error(
        `Failed to get current branch: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async getDiff(staged: boolean = true): Promise<string> {
    const args = staged ? ["diff", "--staged"] : ["diff"];
    try {
      const { stdout } = await execAsync("git", args, { cwd: this.cwd });
      return stdout;
    } catch (error) {
      throw new Error(
        `Failed to get diff: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  toUrlFriendly(str: string) {
    return str
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
}
