import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import type { Project } from "../types/index.js";
import { BranchNameStyle } from "../types/index.js";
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

test("selectProject: returns null when no projects are configured", async () => {
  assert.equal(await selectProject([]), null);
});

test("selectProject: returns the single project without prompting", async () => {
  const project: Project = { prefix: "feat", branchNameStyle: BranchNameStyle.TYPE_TICKET_TITLE };
  assert.equal(await selectProject([project]), project);
});

test("startWork: dry-run with all overrides returns the branch name without touching JIRA", async () => {
  const dir = await setupRepo();
  process.chdir(dir);
  try {
    const name = await startWork("DC-1", { dryRun: true, type: "feature", title: "add dark mode" });
    // Default style (issue-type/ticket-id/title) with the url-friendly title slug.
    assert.equal(name, "feature/DC-1/add-dark-mode");
  } finally {
    process.chdir("/");
    await rm(dir, { recursive: true, force: true });
  }
});

test("startWork: rejects an invalid --type override even in dry-run", async () => {
  const dir = await setupRepo();
  process.chdir(dir);
  try {
    await assert.rejects(
      () => startWork("DC-1", { dryRun: true, type: "banana", title: "x" }),
      /Invalid branch type 'banana'/,
    );
  } finally {
    process.chdir("/");
    await rm(dir, { recursive: true, force: true });
  }
});

test("startWork: throws when not run inside a git repository", async () => {
  // tmpdir itself is not a git repo
  const dir = await mkdtemp(join(tmpdir(), "jc-nogit-"));
  process.chdir(dir);
  try {
    await assert.rejects(
      () => startWork("DC-1", { dryRun: true, type: "feature", title: "x" }),
      /Please run this command from within a git repository/,
    );
  } finally {
    process.chdir("/");
    await rm(dir, { recursive: true, force: true });
  }
});
