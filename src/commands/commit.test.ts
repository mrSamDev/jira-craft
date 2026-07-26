import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildValidationPrompt, commit } from "./commit.js";
import type { JiraIssue } from "../types/index.js";

describe("buildValidationPrompt", () => {
  it("includes ticket title and description", () => {
    const prompt = buildValidationPrompt(
      { title: "Add dark mode", description: "- Toggle in settings\n- Persist choice" },
      "diff --git a/src/app.tsx b/src/app.tsx\n+const darkMode = true",
    );

    assert.ok(prompt.includes('Jira ticket: "Add dark mode"'));
    assert.ok(prompt.includes("- Toggle in settings"));
    assert.ok(prompt.includes("- Persist choice"));
    assert.ok(prompt.includes("ALL REQUIREMENTS MET"));
  });

  it("includes diff in code block", () => {
    const prompt = buildValidationPrompt(
      { title: "Fix bug", description: "" },
      "diff --git a/src/index.ts b/src/index.ts\n-foo\n+bar",
    );

    assert.ok(prompt.includes("```diff"));
    assert.ok(prompt.includes("+bar"));
  });

  it("handles empty description", () => {
    const prompt = buildValidationPrompt(
      { title: "Fix bug", description: "" },
      "diff --git a/src/index.ts",
    );

    assert.ok(prompt.includes("(No description provided in Jira)"));
  });

  it("handles empty diff", () => {
    const prompt = buildValidationPrompt(
      { title: "Fix bug", description: "Fix the thing" },
      "",
    );

    assert.ok(prompt.includes("No staged changes found"));
  });
});

describe("commit", () => {
  it("throws when not in a git repo", async () => {
    const mockGit = {
      isGitRepository: async () => false,
      getCurrentBranch: async () => "main",
      getDiff: async (_staged?: boolean) => "",
    };

    await assert.rejects(
      () => commit({ gitService: mockGit as never }),
      /Please run this command from within a git repository/,
    );
  });

  it("throws when branch has no Jira ID", async () => {
    const mockGit = {
      isGitRepository: async () => true,
      getCurrentBranch: async () => "main",
      getDiff: async (_staged?: boolean) => "",
    };

    await assert.rejects(
      () => commit({ gitService: mockGit as never }),
      /Could not find a JIRA ticket ID in branch name "main"/,
    );
  });

  it("throws when no harness command configured", async () => {
    const mockGit = {
      isGitRepository: async () => true,
      getCurrentBranch: async () => "feature/DC-123/test",
      getDiff: async (_staged?: boolean) => "",
    };

    const mockJira = {
      getIssue: async (_key: string): Promise<JiraIssue> => ({
        title: "Test",
        issueType: "Task",
        priority: "Medium",
        descriptionRaw: null,
      }),
    };

    // Override config to return no harness command
    const { configManager } = await import("../utils/config.js");
    const origLoad = configManager.load.bind(configManager);
    configManager.load = async () => ({
      jira: { baseUrl: "", username: "", token: "" },
      git: {},
      commit: {},
    });

    try {
      await assert.rejects(
        () => commit({ gitService: mockGit as never, jiraService: mockJira as never }),
        /No AI harness configured/,
      );
    } finally {
      configManager.load = origLoad;
    }
  });

  it("runs validation and returns result", async () => {
    const mockGit = {
      isGitRepository: async () => true,
      getCurrentBranch: async () => "feature/DC-123/test",
      getDiff: async (_staged?: boolean) => "diff --git a/src/index.ts",
    };

    const mockJira = {
      getIssue: async (_key: string): Promise<JiraIssue> => ({
        title: "Add dark mode",
        issueType: "Task",
        priority: "Medium",
        descriptionRaw: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Add a toggle" }] },
          ],
        },
      }),
    };

    const mockHarness = {
      run: async (_cmd: string, _prompt: string) => "ALL REQUIREMENTS MET",
    };

    const { configManager } = await import("../utils/config.js");
    const origLoad = configManager.load.bind(configManager);
    configManager.load = async () => ({
      jira: { baseUrl: "https://test.atlassian.net", username: "u", token: "t" },
      git: {},
      commit: { harnessCommand: 'claude -p "{prompt}"' },
    });

    try {
      // Should not throw
      await commit({
        gitService: mockGit as never,
        jiraService: mockJira as never,
        harnessService: mockHarness as never,
      });
    } finally {
      configManager.load = origLoad;
    }
  });
});
