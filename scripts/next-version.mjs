#!/usr/bin/env node
/**
 * Works out the next version tag for the Release workflow (SemVer).
 *
 *   git tag --list 'v*' | node scripts/next-version.mjs <bump> <stage>
 *
 * bump:  patch | minor | major   (which number goes up)
 * stage: none | alpha | beta | rc (none = a stable release)
 *
 * - A stable release bumps the latest stable tag: v1.0.0 + minor = v1.1.0.
 * - A pre-release starts a line on the next version: v1.0.0 + minor + beta = v1.1.0-beta.1.
 * - While a line is open (pre-releases newer than the latest stable), new runs
 *   continue it whatever the bump: beta.1 -> beta.2 -> rc.1, and a stable run
 *   finishes it (v1.1.0). A line can't step back from rc to beta.
 */

export const STAGES = ["alpha", "beta", "rc"];

const TAG = /^v(\d+)\.(\d+)\.(\d+)(?:-(alpha|beta|rc)\.(\d+))?$/;

export function parse(tag) {
  const m = TAG.exec(tag.trim());
  if (!m) return null;
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], stage: m[4] ?? null, n: m[5] ? Number(m[5]) : null };
}

const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const show = (core) => `v${core.join(".")}`;

export function nextVersion(tags, bump, stage = "none") {
  if (!["patch", "minor", "major"].includes(bump)) throw new Error(`Unknown bump "${bump}": use patch, minor or major.`);
  if (stage !== "none" && !STAGES.includes(stage)) throw new Error(`Unknown stage "${stage}": use none, alpha, beta or rc.`);

  const parsed = tags.map(parse).filter(Boolean);
  const stable = parsed.filter((t) => !t.stage).reduce((max, t) => (compare(t.core, max) > 0 ? t.core : max), [0, 0, 0]);
  const open = parsed
    .filter((t) => t.stage && compare(t.core, stable) > 0)
    .reduce((max, t) => (!max || compare(t.core, max) > 0 ? t.core : max), null);

  if (open) {
    if (stage === "none") return show(open);
    const line = parsed.filter((t) => t.stage && compare(t.core, open) === 0);
    const furthest = Math.max(...line.map((t) => STAGES.indexOf(t.stage)));
    if (STAGES.indexOf(stage) < furthest) {
      throw new Error(`${show(open)} is already at ${STAGES[furthest]}: release another ${STAGES[furthest]}, or the stable ${show(open)}.`);
    }
    const n = Math.max(0, ...line.filter((t) => t.stage === stage).map((t) => t.n)) + 1;
    return `${show(open)}-${stage}.${n}`;
  }

  const [major, minor, patch] = stable;
  const core = bump === "major" ? [major + 1, 0, 0] : bump === "minor" ? [major, minor + 1, 0] : [major, minor, patch + 1];
  return stage === "none" ? show(core) : `${show(core)}-${stage}.1`;
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const [bump, stage = "none"] = process.argv.slice(2);
  const input = await new Promise((resolve) => {
    let data = "";
    process.stdin.on("data", (c) => (data += c));
    process.stdin.on("end", () => resolve(data));
  });
  try {
    process.stdout.write(nextVersion(input.split("\n").filter(Boolean), bump, stage) + "\n");
  } catch (e) {
    process.stderr.write(e.message + "\n");
    process.exit(1);
  }
}
