// Builds the small Java agent the launcher carries (see Patience.java) into its resources.
// Needs a JDK of version 9 or newer that still builds for Java 8: node launcher/patience/build.mjs [path to the JDK]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const jdk = process.argv[2] || process.env.JAVA_HOME;
const run = (tool, ...args) => execFileSync(jdk ? join(jdk, "bin", tool) : tool, args, { stdio: "inherit" });
const source = join(here, "Patience.java");
// The launcher's tests compare this sum with the source: a jar of an older one is noticed.
const sum = createHash("sha256").update(readFileSync(source, "utf8").replaceAll("\r", "")).digest("hex");
const work = mkdtempSync(join(tmpdir(), "forum-patience-"));
try {
  const manifest = join(work, "MANIFEST.MF");
  writeFileSync(manifest, `Premain-Class: ru.forumminecraft.patience.Patience\nSource-Sum: ${sum.slice(0, 32)}\n`);
  run("javac", "--release", "8", "-Xlint:all,-options", "-d", join(work, "classes"), source);
  run("jar", "--create", "--date=2026-01-01T00:00:00Z", "--file", join(here, "../src-tauri/resources/forum-patience.jar"), "--manifest", manifest, "-C", join(work, "classes"), ".");
} finally {
  rmSync(work, { recursive: true, force: true });
}
