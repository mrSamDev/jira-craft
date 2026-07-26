import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { HarnessService, parseCommand } from "./harness-service.js";

describe("parseCommand", () => {
  it("splits simple command with args", () => {
    assert.deepEqual(parseCommand('claude -p "hello"'), { cmd: "claude", args: ["-p", "hello"] });
  });

  it("handles single-quoted args", () => {
    assert.deepEqual(parseCommand("claude -p 'hello world'"), {
      cmd: "claude",
      args: ["-p", "hello world"],
    });
  });

  it("handles double-quoted args with spaces", () => {
    assert.deepEqual(parseCommand('claude -p "hello world"'), {
      cmd: "claude",
      args: ["-p", "hello world"],
    });
  });

  it("handles no args", () => {
    assert.deepEqual(parseCommand("claude"), { cmd: "claude", args: [] });
  });

  it("throws on empty input", () => {
    assert.throws(() => parseCommand(""), /Command template is empty/);
  });

  it("throws on unterminated quote", () => {
    assert.throws(() => parseCommand('claude -p "hello'), /Unterminated quote/);
  });
});

describe("HarnessService", () => {
  it("runs command and returns stdout", async () => {
    const mockExec = async (_cmd: string, _args: string[]) => ({
      stdout: "ALL REQUIREMENTS MET",
    });

    const service = new HarnessService(mockExec);
    const result = await service.run('claude -p "{prompt}"', "validate this");
    assert.equal(result, "ALL REQUIREMENTS MET");
  });

  it("substitutes prompt into template", async () => {
    const captured: string[] = [];
    const mockExec = async (cmd: string, args: string[]) => {
      captured.push(cmd, ...args);
      return { stdout: "ok" };
    };

    const service = new HarnessService(mockExec);
    await service.run('claude -p "{prompt}"', "my prompt");

    assert.ok(captured[1] === "-p");
    assert.ok(captured[2] === "my prompt");
  });

  it("throws when template lacks {prompt} placeholder", async () => {
    const service = new HarnessService();
    await assert.rejects(
      () => service.run("claude --version", "anything"),
      (e: unknown) => e instanceof Error && e.message.includes('"{prompt}"'),
    );
  });

  it("handles multi-word prompts in quotes", async () => {
    const captured: string[] = [];
    const mockExec = async (cmd: string, args: string[]) => {
      captured.push(cmd, ...args);
      return { stdout: "ok" };
    };

    const service = new HarnessService(mockExec);
    await service.run('claude -p "{prompt}"', "validate this diff");

    assert.equal(captured[2], "validate this diff");
  });

  it("handles codex-style template", async () => {
    const captured: string[] = [];
    const mockExec = async (cmd: string, args: string[]) => {
      captured.push(cmd, ...args);
      return { stdout: "ok" };
    };

    const service = new HarnessService(mockExec);
    await service.run('codex "{prompt}"', "review this");

    assert.equal(captured[0], "codex");
    assert.equal(captured[1], "review this");
  });
});
