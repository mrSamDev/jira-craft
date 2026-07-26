interface JiraConfig {
  baseUrl: string;
  token: string;
  username: string;
}

export interface JiraIssue {
  title: string;
  issueType: string;
  priority: string;
  descriptionRaw?: unknown;
}

export interface JiraResponse {
  fields: {
    summary: string;
    issuetype: {
      name: string;
    };
    priority: {
      name: string;
    };
    description?: unknown;
  };
}

export enum BranchNameStyle {
  PREFIX_TYPE_TICKET_TITLE = "prefix/issue-type/ticket-id-title",
  PREFIX_TYPE_TICKET_SLASH_TITLE = "prefix/issue-type/ticket-id/title",
  TYPE_TICKET_TITLE = "issue-type/ticket-id/title",
}

export interface Project {
  prefix?: string;
  branchNameStyle?: BranchNameStyle;
}

interface GitConfig {
  projects?: Project[];
}

export interface StartWorkOptions {
  type?: string;
  title?: string;
  dryRun?: boolean;
}

export interface CommitConfig {
  harnessCommand?: string;
}

export interface Config {
  jira: JiraConfig;
  git: GitConfig;
  commit?: CommitConfig;
}
