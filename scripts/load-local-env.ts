import fs from "node:fs";
import path from "node:path";

function parseEnvFile(contents: string) {
  for (const line of contents.split(/\r?\n/)) {
    const trimmedLine = line.trim();

    if (!trimmedLine || trimmedLine.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmedLine.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmedLine.slice(0, separatorIndex).trim();
    let value = trimmedLine.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

export function loadLocalEnv() {
  const candidateFiles = [".env.local", ".env"];

  for (const candidateFile of candidateFiles) {
    const filePath = path.resolve(process.cwd(), candidateFile);

    if (fs.existsSync(filePath)) {
      parseEnvFile(fs.readFileSync(filePath, "utf8"));
    }
  }
}
