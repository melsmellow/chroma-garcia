import fs from "fs";
import os from "os";
import path from "path";

import {
  LOG_FILE_CAP_BYTES,
  appendCapped,
  backupLogPath,
  log,
  redactValue,
} from "../src/lib/logger";
import { isRequestId, resolveRequestId } from "../src/lib/request-id";

const requestId = "11111111-1111-4111-8111-111111111111";
const canaryPassword = "CanaryPass";
const canaryToken = "CanaryToken";
const canaryBearer = "CanaryBearer";
const canaryEmail = "canary@example.com";
const canaryMessage = "CanaryContactMessage";

const chunks: string[] = [];
const originalWrite = process.stdout.write.bind(process.stdout);

process.stdout.write = ((chunk: string | Uint8Array) => {
  chunks.push(String(chunk));
  return true;
}) as typeof process.stdout.write;

delete process.env.LOG_FILE;

const unsetLine = log({
  level: "error",
  message: "sample failure",
  requestId,
  source: "server",
  event: "logger.sample",
  password: canaryPassword,
  token: canaryToken,
  authorization: `Bearer ${canaryBearer}`,
  cookie: "session=secret",
  email: canaryEmail,
  messageBody: canaryMessage,
  errorMessage: `Bearer ${canaryBearer} for ${canaryEmail}`,
});

process.stdout.write = originalWrite;

const parsed = JSON.parse(unsetLine) as Record<string, unknown>;

if (
  typeof parsed.timestamp !== "string" ||
  parsed.level !== "error" ||
  parsed.service !== "chroma-garcia" ||
  !parsed.environment ||
  parsed.requestId !== requestId
) {
  throw new Error(`missing required fields: ${unsetLine}`);
}

if (fs.existsSync(path.resolve("logs"))) {
  throw new Error("unset LOG_FILE created logs/");
}

if (!chunks.some((chunk) => chunk.includes(requestId))) {
  throw new Error("sample line was not written to stdout");
}

const redacted = JSON.stringify(
  redactValue({
    password: canaryPassword,
    token: canaryToken,
    authorization: `Bearer ${canaryBearer}`,
    cookie: "session=secret",
    email: canaryEmail,
    message: canaryMessage,
    note: `Bearer ${canaryBearer} ${canaryEmail}`,
  }),
);

const written = `${unsetLine}\n${redacted}`;

for (const canary of [
  canaryPassword,
  canaryToken,
  canaryBearer,
  canaryEmail,
  canaryMessage,
]) {
  if (written.includes(canary)) {
    throw new Error(`canary leaked: ${canary}`);
  }
}

const malformed = "not a uuid";
const replaced = resolveRequestId(malformed);

if (!isRequestId(replaced) || replaced === malformed) {
  throw new Error("malformed request id was kept");
}

if (resolveRequestId(requestId) !== requestId) {
  throw new Error("valid request id was replaced");
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chroma-logs-"));
const live = path.join(dir, "app.jsonl");
const cap = 80;

appendCapped(live, `${"a".repeat(60)}\n`, cap);
appendCapped(live, `${"b".repeat(60)}\n`, cap);

const backup = backupLogPath(live);
const liveSize = fs.statSync(live).size;
const backupSize = fs.statSync(backup).size;

if (liveSize + backupSize > cap * 2) {
  throw new Error(
    `rotation exceeded cap: live ${liveSize} backup ${backupSize} cap ${cap}`,
  );
}

if (liveSize > cap || backupSize > cap) {
  throw new Error("a rotated file exceeded the cap");
}

if (!live.endsWith(".jsonl") || !backup.endsWith(".jsonl")) {
  throw new Error("rotated files do not match *.jsonl");
}

if (LOG_FILE_CAP_BYTES !== 10 * 1024 * 1024) {
  throw new Error("production cap is not 10 MB");
}

fs.rmSync(dir, { recursive: true });

console.log("logger checks passed");
