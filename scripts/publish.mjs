import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const target = process.argv[2] ?? "../LandingPageV2-API";
const apiRoot = resolve(process.cwd(), target);
const dist = resolve(process.cwd(), "dist");
const adminDist = resolve(apiRoot, "admin-dist");

if (!existsSync(dist)) {
  console.error("No existe dist/. Ejecuta `npm run build` antes de publicar.");
  process.exit(1);
}

if (!existsSync(resolve(apiRoot, "app")) || !existsSync(resolve(apiRoot, "requirements.txt"))) {
  console.error(`No parece el repositorio de la API: ${apiRoot}`);
  console.error("Uso: npm run publish:api -- <ruta-al-repo-de-la-API>");
  process.exit(1);
}

rmSync(adminDist, { recursive: true, force: true });
mkdirSync(adminDist, { recursive: true });
cpSync(dist, adminDist, { recursive: true });

console.log(`Build copiado a ${adminDist}`);
console.log("Ahora haz commit y push en el repo de la API para desplegar.");
