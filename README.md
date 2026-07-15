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

### Branch name styles

| Style | Example |
|---|---|
| `prefix/type/id-title` | `feat/feature/DC-123-add-new-feature` |
| `prefix/type/id/title` | `feat/feature/DC-123/add-new-feature` |
| `type/id/title` | `feature/DC-123/add-new-feature` |

## Development

```bash
pnpm install
pnpm test      # run tests
pnpm build     # build to dist/cli.js
pnpm dev       # run from source (tsx)
```

## License

MIT