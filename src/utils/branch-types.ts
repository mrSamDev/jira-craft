export const BRANCH_TYPES = {
  Story: "feature",
  Bug: "bugfix",
  Task: "task",
  "Sub-task": "task",
  Improvement: "improvement",
  Hotfix: "hotfix",
} as const;

export type BranchType = (typeof BRANCH_TYPES)[keyof typeof BRANCH_TYPES];

export function resolveBranchType(
  issueType: string,
  override: string | undefined,
  fallback: (s: string) => string,
): BranchType {
  if (override) return override as BranchType;

  const lower = issueType.toLowerCase();
  const mapped = Object.entries(BRANCH_TYPES).find(([k]) => k.toLowerCase() === lower)?.[1];
  return (mapped as BranchType | undefined)
    || (fallback(issueType) as BranchType)
    || "task";
}