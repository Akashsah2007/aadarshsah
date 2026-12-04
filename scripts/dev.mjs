// `npm run dev`: runs the Express + Vite server with tsx in watch mode.
// stdin is detached on purpose — on Windows, some tools that launch dev
// servers keep stdin as an open pipe, and inheriting it can stall startup.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const tsx = fileURLToPath(new URL("../node_modules/tsx/dist/cli.mjs", import.meta.url));
const child = spawn(process.execPath, [tsx, "watch", "--clear-screen=false", "server/index.ts"], {
  stdio: ["ignore", "inherit", "inherit"],
  env: process.env,
});

child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => child.kill(sig));
