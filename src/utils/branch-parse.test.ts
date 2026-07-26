import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { extractJiraId } from "./branch-parse.js";

describe("extractJiraId", () => {
  it("extracts ID from prefix/type/id-title style", () => {
    assert.equal(extractJiraId("feat/feature/DC-123-add-dark-mode"), "DC-123");
  });

  it("extracts ID from prefix/type/id/title style", () => {
    assert.equal(extractJiraId("feat/feature/DC-123/add-dark-mode"), "DC-123");
  });

  it("extracts ID from type/id/title style", () => {
    assert.equal(extractJiraId("feature/DC-123/add-dark-mode"), "DC-123");
  });

  it("extracts ID from bare ticket ID branch", () => {
    assert.equal(extractJiraId("DC-123"), "DC-123");
  });

  it("extracts ID with multi-letter project prefix", () => {
    assert.equal(extractJiraId("JIRACRAFT-42/some-feature"), "JIRACRAFT-42");
  });

  it("returns null when no Jira ID present", () => {
    assert.equal(extractJiraId("main"), null);
  });

  it("returns null for empty string", () => {
    assert.equal(extractJiraId(""), null);
  });

  it("returns null for branch with lowercase project prefix", () => {
    assert.equal(extractJiraId("feature/dc-123/title"), null);
  });

  it("extracts first ID when multiple matches exist", () => {
    assert.equal(extractJiraId("DC-123-and-ABC-456"), "DC-123");
  });
});
