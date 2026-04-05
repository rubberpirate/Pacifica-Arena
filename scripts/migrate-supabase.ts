import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadLocalEnv } from "./load-local-env";

loadLocalEnv();

const databaseUrl = process.env.SUPABASE_DB_URL;

if (!databaseUrl) {
  console.error(
    "Missing SUPABASE_DB_URL. Add it to your shell or .env.local before running db:migrate.",
  );
  process.exit(1);
}

const migrationDirectory = path.resolve(process.cwd(), "supabase/migrations");

if (!fs.existsSync(migrationDirectory)) {
  console.error(`Migration directory not found: ${migrationDirectory}`);
  process.exit(1);
}

const migrationFiles = fs
  .readdirSync(migrationDirectory)
  .filter((fileName) => fileName.endsWith(".sql"))
  .sort();

if (migrationFiles.length === 0) {
  console.error("No SQL migration files were found.");
  process.exit(1);
}

for (const migrationFile of migrationFiles) {
  const absoluteMigrationPath = path.join(migrationDirectory, migrationFile);
  console.log(`Applying ${migrationFile}...`);

  const result = spawnSync(
    "psql",
    [databaseUrl, "-v", "ON_ERROR_STOP=1", "-f", absoluteMigrationPath],
    {
      cwd: process.cwd(),
      stdio: "inherit",
    },
  );

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("Supabase migrations applied successfully.");
