import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const child = spawn(
  "java",
  ["-jar", path.join(root, "backend/build/chaka-server.jar")],
  { cwd: root, stdio: "inherit", env: process.env },
);
child.on("error", () => {
  console.error("No se pudo iniciar Java. Instala Java 17 o superior.");
  process.exit(1);
});
child.on("exit", (code) => process.exit(code || 0));
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
