import fs from "node:fs/promises";
import path from "node:path";
import {maven} from "./maven.mjs";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const resources = path.join(root, "backend/src/main/resources");
await fs.mkdir(resources, { recursive: true });
for (const name of ["catalog.json", "library.json", "study-catalog.json"]) {
  try {
    await fs.copyFile(
      path.join(root, "shared", name),
      path.join(resources, name),
    );
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
const staticDir = path.join(resources, "static");
if (!path.resolve(staticDir).startsWith(path.resolve(resources) + path.sep))
  throw new Error("Ruta estática inválida");
await fs.rm(staticDir, { recursive: true, force: true });
await fs.cp(path.join(root, "frontend/dist"), staticDir, { recursive: true });
maven(['verify']);
await fs.mkdir(path.join(root, "backend/build"), { recursive: true });
await fs.copyFile(
  path.join(root, "backend/target/chaka-server.jar"),
  path.join(root, "backend/build/chaka-server.jar"),
);
console.log("Backend Spring Boot compilado y verificado.");
