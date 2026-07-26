/**
 * Extract Jira issue ID from a git branch name.
 * Jira IDs follow the pattern PROJECT-123 (one or more uppercase letters, hyphen, digits).
 */
export function extractJiraId(branchName: string): string | null {
  const match = branchName.match(/([A-Z]+-\d+)/);
  return match ? match[1] : null;
}
