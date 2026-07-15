import { styleText } from "node:util";

interface Logger {
  log: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  success: (message: string) => void;
}

const logger: Logger = {
  log: (message: string) => console.log(message),
  error: (message: string) => console.log(styleText("red", `✗ ${message}`)),
  info: (message: string) => console.log(styleText("blue", `ℹ ${message}`)),
  success: (message: string) => console.log(styleText("green", `✓ ${message}`)),
};

export default logger;
