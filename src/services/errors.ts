/**
 * Thrown by GitService when createAndCheckoutBranch targets a name that
 * already exists. Carries a stable `code` so callers can branch on type/code
 * instead of matching the human-readable message string.
 */
export class BranchExistsError extends Error {
  readonly code = "BRANCH_EXISTS" as const;

  constructor(branchName: string) {
    super(`Branch '${branchName}' already exists.`);
    this.name = "BranchExistsError";
  }
}
