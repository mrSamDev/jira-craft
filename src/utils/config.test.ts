import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ConfigManager } from "./config.js";

async function withTempDir<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(join(tmpdir(), "jc-cfg-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const DEFAULT_CONFIG = {
  jira: { baseUrl: "", token: "", username: "" },
  git: { projects: [] },
};

test("load: returns default config when file does not exist", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "config.json"));
    const config = await cm.load();
    assert.deepEqual(config, DEFAULT_CONFIG);
  });
});

test("save then load roundtrips the config", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "config.json"));
    await cm.save({
      jira: { baseUrl: "https://x.atlassian.net", username: "u", token: "t" },
      git: { projects: [] },
    });
    const loaded = await cm.load();
    assert.equal(loaded.jira.baseUrl, "https://x.atlassian.net");
    assert.equal(loaded.jira.token, "t");
    assert.equal(loaded.jira.username, "u");
  });
});

test("updateSection: merges partial values into an existing section", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "config.json"));
    await cm.save({
      jira: { baseUrl: "https://x", username: "u", token: "t" },
      git: { projects: [] },
    });
    const updated = await cm.updateSection("jira", { token: "new-token" });
    assert.equal(updated.jira.token, "new-token");
    assert.equal(updated.jira.username, "u"); // preserved
    assert.equal(updated.jira.baseUrl, "https://x"); // preserved
  });
});

test("updateSection: replaces git projects list", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "config.json"));
    await cm.save(DEFAULT_CONFIG);
    const updated = await cm.updateSection("git", { projects: [{ prefix: "feat" }] });
    assert.equal(updated.git.projects?.length, 1);
    assert.equal(updated.git.projects?.[0]?.prefix, "feat");
  });
});

test("updateSection: creates the section when no config file exists yet", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "nested", "config.json"));
    const updated = await cm.updateSection("jira", {
      baseUrl: "https://y",
      username: "u2",
      token: "t2",
    });
    assert.equal(updated.jira.baseUrl, "https://y");
    // persisted to disk
    const reloaded = await cm.load();
    assert.equal(reloaded.jira.token, "t2");
  });
});

test("save: writes the config file with owner-only permissions (0o600)", async () => {
  await withTempDir(async (dir) => {
    const cm = new ConfigManager(join(dir, "config.json"));
    await cm.save(DEFAULT_CONFIG);
    const fileStat = await stat(join(dir, "config.json"));
    assert.equal(fileStat.mode & 0o777, 0o600);
  });
});
