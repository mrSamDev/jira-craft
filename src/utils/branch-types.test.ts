import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveBranchType, validateBranchType } from "./branch-types.js";

function toUrlFriendly(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

test("resolveBranchType: maps Story to feature", () => {
  assert.equal(resolveBranchType("Story", undefined, toUrlFriendly), "feature");
});

test("resolveBranchType: case-insensitive match for lowercase 'story'", () => {
  assert.equal(resolveBranchType("story", undefined, toUrlFriendly), "feature");
});

test("resolveBranchType: maps Bug to bugfix", () => {
  assert.equal(resolveBranchType("Bug", undefined, toUrlFriendly), "bugfix");
});

test("resolveBranchType: maps Sub-task to task", () => {
  assert.equal(resolveBranchType("Sub-task", undefined, toUrlFriendly), "task");
});

test("resolveBranchType: override takes precedence over mapping", () => {
  assert.equal(resolveBranchType("Story", "hotfix", toUrlFriendly), "hotfix");
});

test("resolveBranchType: unknown type falls back to url-friendly", () => {
  assert.equal(resolveBranchType("Spike", undefined, toUrlFriendly), "spike");
});

test("resolveBranchType: empty type defaults to task", () => {
  assert.equal(resolveBranchType("", undefined, toUrlFriendly), "task");
});

test("resolveBranchType: rejects invalid override type", () => {
  assert.throws(
    () => resolveBranchType("Story", "not-a-real-type", toUrlFriendly),
    /Invalid branch type 'not-a-real-type'/,
  );
});

test("resolveBranchType: accepts valid override", () => {
  assert.equal(resolveBranchType("Story", "hotfix", toUrlFriendly), "hotfix");
});

test("validateBranchType: returns valid type unchanged", () => {
  assert.equal(validateBranchType("feature"), "feature");
  assert.equal(validateBranchType("bugfix"), "bugfix");
});

test("validateBranchType: throws listing valid types for invalid input", () => {
  assert.throws(
    () => validateBranchType("banana"),
    (err: Error) =>
      /Invalid branch type 'banana'/.test(err.message) &&
      err.message.includes("feature") &&
      err.message.includes("hotfix"),
  );
});
