import { test } from "node:test";
import assert from "node:assert/strict";
import { JiraService } from "./jira-service.js";

const JIRA_JSON = (issueKey: string) =>
  JSON.stringify({
    key: issueKey,
    fields: {
      summary: "Add dark mode",
      issuetype: { name: "Story" },
      priority: { name: "Medium" },
    },
  });

// Canned fetch returning a fixed Response. ky passes a Request + init; we ignore both.
function fakeFetch(body: string, status = 200) {
  return async () =>
    new Response(body, { status, headers: { "content-type": "application/json" } });
}

test("getIssue: parses a 200 response into a JiraIssue", async () => {
  const service = new JiraService(
    "https://example.atlassian.net",
    "user@example.com",
    "token",
    fakeFetch(JIRA_JSON("DC-1"), 200),
  );

  const issue = await service.getIssue("DC-1");

  assert.equal(issue.title, "Add dark mode");
  assert.equal(issue.issueType, "Story");
  assert.equal(issue.priority, "Medium");
});

test("getIssue: 401 maps to invalid credentials message", async () => {
  const service = new JiraService("https://example.atlassian.net", "u", "t", fakeFetch("{}", 401));

  await assert.rejects(
    () => service.getIssue("DC-2"),
    /Invalid JIRA credentials\. Please update your configuration\./,
  );
});

test("getIssue: 404 maps to not-found message including the issue key", async () => {
  const service = new JiraService("https://example.atlassian.net", "u", "t", fakeFetch("{}", 404));

  await assert.rejects(
    () => service.getIssue("DC-404"),
    /JIRA issue DC-404 not found\./,
  );
});

test("getIssue: other non-2xx maps to generic JIRA API error with status", async () => {
  // 403 is not in ky's default retry statusCodes, so this stays instant (no backoff).
  const service = new JiraService("https://example.atlassian.net", "u", "t", fakeFetch("{}", 403));

  await assert.rejects(
    () => service.getIssue("DC-3"),
    /JIRA API error: 403/,
  );
});

test("getIssue: network failure maps to failed-to-fetch message", async () => {
  // fetch rejects → ky wraps as a network error and retries; falls through to the
  // generic branch since it is not an HTTPError.
  const service = new JiraService("https://example.atlassian.net", "u", "t", async () => {
    throw new Error("getaddrinfo ENOTFOUND example.atlassian.net");
  });

  await assert.rejects(
    () => service.getIssue("DC-4"),
    /Failed to fetch JIRA issue: getaddrinfo ENOTFOUND/,
  );
});