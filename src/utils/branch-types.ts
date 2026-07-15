export const BRANCH_TYPES = {
  Story: "feature",
  Bug: "bugfix",
  Task: "task",
  "Sub-task": "task",
  Improvement: "improvement",
  Hotfix: "hotfix",
} as const;

export type BranchType = (typeof BRANCH_TYPES)[keyof typeof BRANCH_TYPES];

const VALID_BRANCH_TYPES = new Set<string>(Object.values(BRANCH_TYPES));

/**
 * Validate a user-supplied branch type (e.g. from `--type`). Throws a clear
 * error listing the valid options when the value is not a known branch type.
 */
export function validateBranchType(type: string): string {
  if (!VALID_BRANCH_TYPES.has(type)) {
    const valid = [...VALID_BRANCH_TYPES].join(", ");
    throw new Error(`Invalid branch type '${type}'. Valid types: ${valid}`);
  }
  return type;
}

/**
 * Resolve the branch type for an issue. The override (when provided) must be a
 * known branch type and is validated. JIRA issue types can be arbitrary custom
 * values, so the fallback path intentionally accepts any url-friendly string.
 */
export function resolveBranchType(
  issueType: string,
  override: string | undefined,
  fallback: (s: string) => string,
): string {
  if (override) return validateBranchType(override);

  const lower = issueType.toLowerCase();
  const mapped = Object.entries(BRANCH_TYPES).find(([k]) => k.toLowerCase() === lower)?.[1];
  return mapped || fallback(issueType) || "task";
}
