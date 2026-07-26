import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execAsync = promisify(execFile);

export type ExecFn = (cmd: string, args: string[]) => Promise<{ stdout: string }>;

/**
 * Run an AI harness command with a prompt.
 *
 * The harness command is a user-configured template string containing
 * a `{prompt}` placeholder, e.g. `claude -p "{prompt}"`.
 *
 * The command is split into the executable and its arguments, then run
 * via execFile to prevent shell injection.
 */
export class HarnessService {
  private readonly execFn: ExecFn;

  constructor(execFn: ExecFn = execAsync) {
    this.execFn = execFn;
  }

  /**
   * Run the harness with the given prompt and return stdout.
   * Throws if the command template is missing the {prompt} placeholder.
   */
  async run(commandTemplate: string, prompt: string): Promise<string> {
    if (!commandTemplate.includes("{prompt}")) {
      throw new Error(
        'Harness command template must include "{prompt}" placeholder, e.g. `claude -p "{prompt}"`',
      );
    }

    const fullCommand = commandTemplate.replace("{prompt}", prompt);
    const parts = parseCommand(fullCommand);

    const { stdout } = await this.execFn(parts.cmd, parts.args);
    return stdout.trim();
  }
}

/**
 * Split a command string into executable and arguments.
 * Handles quoted arguments (single and double quotes).
 */
export function parseCommand(input: string): { cmd: string; args: string[] } {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Command template is empty");
  }

  const args: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (ch === " " && !inSingle && !inDouble) {
      if (current) {
        args.push(current);
        current = "";
      }
      continue;
    }

    current += ch;
  }

  if (current) {
    args.push(current);
  }

  if (inSingle || inDouble) {
    throw new Error("Unterminated quote in command template");
  }

  return { cmd: args[0], args: args.slice(1) };
}
