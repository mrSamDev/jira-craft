# JiraCraft

CLI tool that creates Git branches from JIRA tickets. Fetches ticket details from JIRA and creates properly formatted branch names.

## Install

```bash
pnpm install
pnpm link -g
```

Requires Node.js >=22.12.0.

## Setup

```bash
jc init
```

This walks you through configuring your JIRA credentials and optionally git projects.

## Usage

```bash
jc                              # Interactive menu
jc start-work DC-1234           # Start work on a ticket
jc start-work DC-1234 --dry-run # Preview branch name without creating
jc start-work DC-1234 --type feature --title "add dark mode" --dry-run
jc config                       # Configure settings
jc config jira                  # Configure JIRA credentials
jc config git                   # Configure git projects
jc config commit                # Configure AI harness for commit validation
jc show                         # Show current configuration
jc commit                       # Validate staged changes against JIRA requirements using AI
```

### `jc commit` — AI-powered commit validation

Validates your staged changes against the JIRA ticket requirements using an AI harness.

**How it works:**
1. Extracts the JIRA ticket ID from your current branch name (e.g. `DC-123` from `feature/DC-123/add-dark-mode`)
2. Fetches the ticket title and description from JIRA
3. Gets your staged changes (`git diff --staged`)
4. Sends both to your configured AI harness for validation
5. Displays the AI's assessment

**Setup:**

```bash
jc config commit
```

This prompts you for an AI harness command template. The template must include a `{prompt}` placeholder where the validation prompt will be inserted.

**Examples:**

| Harness | Command template |
|---|---|
| Claude Code | `claude -p "{prompt}"` |
| Codex CLI | `codex "{prompt}"` |
| OpenCode | `opencode run "{prompt}"` |
| Custom | Any command with `{prompt}` placeholder |

**Requirements:**
- Must be inside a git repository
- Branch name must contain a JIRA ticket ID (e.g. `DC-123`)
- Must have staged changes (`git add` before running)
- Must have an AI harness configured

### Flags for `start-work`

| Flag | Description |
|---|---|
| `--type <type>` | Override branch type (feature, bugfix, task, hotfix, improvement) |
| `--title <title>` | Override ticket title |
| `--dry-run` | Preview branch name without creating it |

With `--dry-run`, `--type`, and `--title` all set, the tool skips the JIRA API entirely — useful for previewing branch names offline.

`--type` is validated against the known branch types; an unknown value (e.g. `--type banana`) exits with a clear error listing the valid options.

### Branch name styles

| Style | Example |
|---|---|
| `prefix/type/id-title` | `feat/feature/DC-123-add-new-feature` |
| `prefix/type/id/title` | `feat/feature/DC-123/add-new-feature` |
| `type/id/title` | `feature/DC-123/add-new-feature` |

## Configuration

Settings are stored at `~/.jiracraft/config.json` and can be inspected with `jc show`. The file is created with owner-only permissions (`0600`) so your JIRA username and API token are not readable by other local users.

```json
{
  "jira": {
    "baseUrl": "https://your-domain.atlassian.net",
    "username": "you@example.com",
    "token": "your-api-token"
  },
  "git": {
    "projects": [
      { "prefix": "feat", "branchNameStyle": "issue-type/ticket-id/title" }
    ]
  },
  "commit": {
    "harnessCommand": "claude -p \"{prompt}\""
  }
}
```

### Security note

The API token is stored locally in `~/.jiracraft/config.json` in plaintext, protected by owner-only file permissions (`0600`). This is the same approach used by other CLI tools such as the AWS CLI (`~/.aws/credentials`), GitHub CLI (`~/.config/gh/hosts.yml`), and kubectl (`~/.kube/config`).

The `0600` file mode prevents other local users from reading your credentials. It does **not** protect against:

- **Processes running as your user** — any program you run can read the file.
- **Root or admin users** — file permissions are not enforced for root.
- **Backup or snapshot systems** — the plaintext token is captured in disk images and backups.
- **Shared or network filesystems** — if your home directory is mounted via NFS/SMB, the file-level permission may not meaningfully restrict access at the network layer.

JiraCraft does not integrate with an OS keychain (macOS Keychain, Windows Credential Manager, or Linux Secret Service). If you need stronger protection — for example on a shared machine, a hardened environment, or where malware with same-user access is a concern — consider one of the following:

- **Secret manager wrapper** — use a tool like [Doppler](https://www.doppler.com/), [1Password CLI](https://developer.1password.com/docs/cli/), or [pass](https://www.passwordstore.org/) to retrieve the token at runtime and write it to the config file via a wrapper script.
- **Environment variable** — set `JC_JIRA_TOKEN` (or similar) and have a wrapper write it to the config file before invoking `jc`. Rotate the token regularly and clear the env var after use.
- **Filesystem encryption** — use full-disk encryption (FileVault, LUKS, BitLocker) so the plaintext file is encrypted at rest.

For most single-user developer machines, the `0600` plaintext file is an acceptable tradeoff — it is the industry-standard convention for local CLI tools. For shared or higher-security environments, use one of the alternatives above.

## Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| `JIRA configuration not found. Please run "jc config" first.` | No credentials configured. Run `jc init` or `jc config jira`. |
| `Invalid JIRA credentials. Please update your configuration.` | The API returned 401. Re-run `jc config jira` with a valid username + API token. |
| `JIRA issue <ID> not found.` | The API returned 404. Check the ticket ID and that your token can access the project. |
| `JIRA API error: <status>` | A non-401/404 HTTP error. Inspect the status code (e.g. 403 = forbidden, 5xx = JIRA-side). |
| `Invalid branch type '<value>'. Valid types: ...` | `--type` was given an unknown value. Use one of the listed types. |
| `Please run this command from within a git repository` | `start-work` or `commit` was run outside a git repo. `cd` into your project first. |
| `Could not find a JIRA ticket ID in branch name "<branch>"` | `commit` could not find a JIRA ID in the branch name. Use `start-work` to create properly named branches. |
| `No AI harness configured. Run "jc config commit"...` | `commit` needs a harness command. Run `jc config commit` to set one up. |
| `Failed to fetch JIRA issue: ...` | A network or timeout error reaching JIRA. Check connectivity and `baseUrl`. |

## Development

```bash
pnpm install
pnpm typecheck  # tsc --noEmit
pnpm test       # run tests
pnpm build      # build to dist/cli.js
pnpm dev        # run from source (tsx)
```

## License

MIT