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
jc show                         # Show current configuration
```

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
  }
}
```

### Security note

The API token is stored locally in `~/.jiracraft/config.json` (file mode `0600`). JiraCraft does not integrate with an OS keychain. If you share your home directory or want stronger protection, consider a secret manager and a wrapper that writes the token to the config file at runtime.

## Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| `JIRA configuration not found. Please run "jc config" first.` | No credentials configured. Run `jc init` or `jc config jira`. |
| `Invalid JIRA credentials. Please update your configuration.` | The API returned 401. Re-run `jc config jira` with a valid username + API token. |
| `JIRA issue <ID> not found.` | The API returned 404. Check the ticket ID and that your token can access the project. |
| `JIRA API error: <status>` | A non-401/404 HTTP error. Inspect the status code (e.g. 403 = forbidden, 5xx = JIRA-side). |
| `Invalid branch type '<value>'. Valid types: ...` | `--type` was given an unknown value. Use one of the listed types. |
| `Please run this command from within a git repository` | `start-work` was run outside a git repo. `cd` into your project first. |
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