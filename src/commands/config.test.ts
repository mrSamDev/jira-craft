import assert from "node:assert/strict";
import { test } from "node:test";
import { required } from "./config.js";

test("required: rejects empty string with the given message", () => {
  assert.equal(required("Username is required")(""), "Username is required");
});

test("required: rejects whitespace-only string", () => {
  assert.equal(required("Username is required")("   "), "Username is required");
});

test("required: accepts a non-empty value", () => {
  assert.equal(required("Username is required")("user@example.com"), true);
});
