import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { GitService } from "../services/git-service.js";
import { JiraService } from "../services/jira-service.js";
import type { Project } from "../types/index.js";
import { BranchNameStyle } from "../types/index.js";
import type { StartWorkDeps } from "./start-work.js";
import { selectProject, startWork } from "./start-work.js";

const exec = promisify(execFile);

async function setupRepo(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "jc-sw-"));
  await exec("git", ["init"], { cwd: dir });
  await exec("git", ["config", "user.email", "test@test.com"], { cwd: dir });
  await exec("git", ["config", "user.name", "Test"], { cwd: dir });
  await exec("git", ["commit", "--allow-empty", "-m", "init"], { cwd: dir });
  return dir;
}

async function withRepo<T>(fn: (dir: string, git: GitService) => Promise<T>): Promise<T> {
  const dir = await setupRepo();
  try {
    return await fn(dir, new GitService(dir));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

function jiraStory(issueKey: string, title: string) {
  const json = JSON.stringify({
    key: issueKey,
    fields: { summary: title, issuetype: { name: "Story" }, priority: { name: "Medium" } },
  });
  return new JiraService(
    "https://x.atlassian.net",
    "u",
    "t",
    async () =>
      new Response(json, { status: 200, headers: { "content-type": "application/json" } }),
  );
}

// Prompt stubs: return canned values, ignoring the prompt config.
function always<T>(v: T) {
  return () => Promise.resolve(v);
}
function queue<T>(...vs: T[]) {
  let i = 0;
  return () => Promise.resolve(vs[i++]);
}
// select is generic, so its queue must cast per call to the call-site's T.
function selectQueue(...vs: unknown[]) {
  let i = 0;
  const fn = <T>(_cfg: { message: string; choices: { name: string; value: T }[]; default?: T }) =>
    Promise.resolve(vs[i++] as T);
  return fn;
}
function neverCalled() {
  return () => Promise.reject(new Error("this prompt should not be called"));
}

test("selectProject: returns null when no projects are configured", async () => {
  assert.equal(await selectProject([]), null);
});

test("selectProject: returns the single project without prompting", async () => {
  const project: Project = { prefix: "feat", branchNameStyle: BranchNameStyle.TYPE_TICKET_TITLE };
  assert.equal(await selectProject([project]), project);
});

test("startWork: dry-run with all overrides returns the branch name without touching JIRA", async () => {
  await withRepo(async (dir, git) => {
    const name = await startWork(
      "DC-1",
      { dryRun: true, type: "feature", title: "add dark mode" },
      { gitService: git },
    );
    assert.equal(name, "feature/DC-1/add-dark-mode");
    void dir;
  });
});

test("startWork: rejects an invalid --type override even in dry-run", async () => {
  await withRepo(async (_dir, git) => {
    await assert.rejects(
      () => startWork("DC-1", { dryRun: true, type: "banana", title: "x" }, { gitService: git }),
      /Invalid branch type 'banana'/,
    );
  });
});

test("startWork: throws when not run inside a git repository", async () => {
  const dir = await mkdtemp(join(tmpdir(), "jc-nogit-"));
  try {
    await assert.rejects(
      () =>
        startWork(
          "DC-1",
          { dryRun: true, type: "feature", title: "x" },
          { gitService: new GitService(dir) },
        ),
      /Please run this command from within a git repository/,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("startWork: happy path fetches JIRA, confirms, and creates the branch", async () => {
  await withRepo(async (dir, git) => {
    const config = {
      jira: { baseUrl: "https://x.atlassian.net", username: "u", token: "t" },
      git: {
        projects: [{ prefix: "app", branchNameStyle: BranchNameStyle.PREFIX_TYPE_TICKET_TITLE }],
      },
    };
    const deps: StartWorkDeps = {
      gitService: git,
      jiraService: jiraStory("DC-1", "Add dark mode"),
      config,
      confirm: always(true),
      input: neverCalled(),
      select: neverCalled(),
    };

    await startWork("DC-1", {}, deps);

    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "app/feature/DC-1-add-dark-mode");
  });
});

test("startWork: override path applies a custom title and branch type from prompts", async () => {
  await withRepo(async (dir, git) => {
    const projects: Project[] = [
      { prefix: "app", branchNameStyle: BranchNameStyle.PREFIX_TYPE_TICKET_TITLE },
      { prefix: "web", branchNameStyle: BranchNameStyle.PREFIX_TYPE_TICKET_SLASH_TITLE },
    ];
    const config = {
      jira: { baseUrl: "https://x.atlassian.net", username: "u", token: "t" },
      git: { projects },
    };
    const deps: StartWorkDeps = {
      gitService: git,
      jiraService: jiraStory("DC-2", "Original title"),
      config,
      // reject the suggested details → enter a new title → pick a branch type
      confirm: always(false),
      input: always("fix login bug"),
      select: selectQueue(projects[1], "hotfix"),
    };

    await startWork("DC-2", {}, deps);

    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "web/hotfix/DC-2/fix-login-bug");
  });
});

test("startWork: when the branch already exists, offers to checkout the existing one", async () => {
  await withRepo(async (dir, git) => {
    // Pre-create the branch that startWork will compute, so createAndCheckoutBranch
    // throws BranchExistsError and the flow falls through to the checkout prompt.
    await exec("git", ["checkout", "-b", "feature/DC-3/add-dark-mode"], { cwd: dir });
    await exec("git", ["checkout", "master"], { cwd: dir });

    const config = {
      jira: { baseUrl: "https://x.atlassian.net", username: "u", token: "t" },
      git: { projects: [] },
    };
    const deps: StartWorkDeps = {
      gitService: git,
      jiraService: jiraStory("DC-3", "Add dark mode"),
      config,
      // 1st confirm: use details (true); 2nd confirm: checkout existing branch (true)
      confirm: queue(true, true),
      input: neverCalled(),
      select: neverCalled(),
    };

    await startWork("DC-3", {}, deps);

    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "feature/DC-3/add-dark-mode");
  });
});
