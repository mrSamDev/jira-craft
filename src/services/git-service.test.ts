import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { BranchExistsError } from "./errors.js";
import { GitService } from "./git-service.js";

const exec = promisify(execFile);

async function setupRepo(): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "jc-test-"));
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

test("createAndCheckoutBranch: does not expand shell metacharacters", async () => {
  await withRepo(async (dir, git) => {
    await git.createAndCheckoutBranch("feature/$(whoami)/test");
    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "feature/$(whoami)/test", "shell expansion occurred");
  });
});

test("createAndCheckoutBranch: creates valid branch", async () => {
  await withRepo(async (dir, git) => {
    await git.createAndCheckoutBranch("feature/DC-123/add-dark-mode");
    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "feature/DC-123/add-dark-mode");
  });
});

test("createAndCheckoutBranch: throws BranchExistsError when branch exists", async () => {
  await withRepo(async (_dir, git) => {
    await git.createAndCheckoutBranch("feature/DC-123/test");
    await assert.rejects(
      () => git.createAndCheckoutBranch("feature/DC-123/test"),
      (err: unknown) => err instanceof BranchExistsError && err.code === "BRANCH_EXISTS",
    );
  });
});

test("checkoutBranch: switches to existing branch", async () => {
  await withRepo(async (dir, git) => {
    await git.createAndCheckoutBranch("feature/DC-123/test");
    await exec("git", ["checkout", "master"], { cwd: dir });
    await git.checkoutBranch("feature/DC-123/test");
    const { stdout } = await exec("git", ["branch", "--show-current"], { cwd: dir });
    assert.equal(stdout.trim(), "feature/DC-123/test");
  });
});

test("isGitRepository: true inside a repo, false outside", async () => {
  await withRepo(async (dir, git) => {
    assert.equal(await git.isGitRepository(), true);
    assert.equal(await new GitService(tmpdir()).isGitRepository(), false);
    void dir;
  });
});

test("formatBranchName: sanitizes title to url-friendly slug", () => {
  const git = new GitService();

  const result = git.formatBranchName({
    type: "feature",
    ticketId: "DC-123",
    title: "Add Dark Mode Support!",
  });

  assert.equal(result, "feature/DC-123/add-dark-mode-support");
});

test("formatBranchName: strips shell metacharacters from title", () => {
  const git = new GitService();

  const result = git.formatBranchName({
    type: "feature",
    ticketId: "DC-123",
    title: "fix; rm -rf /",
  });

  assert.ok(!result.includes("rm -rf"));
  assert.ok(result.includes("DC-123"));
});
