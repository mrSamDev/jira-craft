import type { Options } from "ky";
import ky, { isHTTPError } from "ky";
import type { JiraIssue, JiraResponse } from "../types";
import { configManager } from "../utils/config";

type FetchFn = NonNullable<Options["fetch"]>;

export class JiraService {
  private api: typeof ky;

  constructor(baseUrl: string, username: string, token: string, fetchFn?: FetchFn) {
    this.api = ky.create({
      baseUrl,
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${Buffer.from(`${username}:${token}`).toString("base64")}`,
      },
      retry: {
        limit: 2,
        methods: ["get"],
      },
      timeout: 10000,
      ...(fetchFn ? { fetch: fetchFn } : {}),
    });
  }

  static async initialize(): Promise<JiraService> {
    const config = await configManager.load();
    const { baseUrl, username, token } = config.jira;

    if (!baseUrl || !username || !token) {
      throw new Error('JIRA configuration not found. Please run "jc config" first.');
    }

    return new JiraService(baseUrl, username, token);
  }

  async getIssue(issueKey: string): Promise<JiraIssue> {
    try {
      const response = await this.api.get(`rest/api/3/issue/${issueKey}`).json<JiraResponse>();

      return {
        title: response.fields.summary,
        issueType: response.fields.issuetype.name,
        priority: response.fields.priority.name,
        descriptionRaw: response.fields.description,
      };
    } catch (error: unknown) {
      throw mapJiraError(error, issueKey);
    }
  }
}

/**
 * Map a fetch/ky error to a user-friendly message. Uses ky's public
 * `isHTTPError` type guard rather than sniffing for a `response` property, so
 * a ky version bump cannot silently break the type narrowing.
 */
export function mapJiraError(error: unknown, issueKey: string): Error {
  if (isHTTPError(error)) {
    const status = error.response.status;
    switch (status) {
      case 401:
        return new Error("Invalid JIRA credentials. Please update your configuration.");
      case 404:
        return new Error(`JIRA issue ${issueKey} not found.`);
      default:
        return new Error(`JIRA API error: ${status}`);
    }
  }
  return new Error(
    `Failed to fetch JIRA issue: ${error instanceof Error ? error.message : String(error)}`,
  );
}
