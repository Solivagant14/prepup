/**
 * The version a build reports (the MCP connector and /health). Vercel builds
 * a commit, not a tag, so we ask GitHub which release tag points at it. The
 * Release workflow pushes the tag before it moves `production`, so a release
 * build finds its tag; staging and previews have none and report branch-commit.
 */
import { execFileSync } from "node:child_process";
import { STAGES, parse } from "./next-version.mjs";

/** Newest first: by core version, then stable before rc before beta before alpha, then count. */
function compare(a, b) {
  const pa = parse(a);
  const pb = parse(b);
  const core = pa.core[0] - pb.core[0] || pa.core[1] - pb.core[1] || pa.core[2] - pb.core[2];
  if (core) return core;
  const rank = (t) => (t.stage ? STAGES.indexOf(t.stage) : STAGES.length);
  return rank(pa) - rank(pb) || (pa.n ?? 0) - (pb.n ?? 0);
}

/**
 * sha: the commit being built. ref: its branch. lsRemote: `git ls-remote --tags` output.
 * Returns e.g. "1.0.0-beta.2", "main-c8c9f08", or "dev" outside Vercel.
 */
export function versionFor({ sha, ref, lsRemote = "" }) {
  if (!sha) return "dev";
  const tags = lsRemote
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter(([commit, name]) => commit === sha && name?.startsWith("refs/tags/"))
    .map(([, name]) => name.slice("refs/tags/".length).replace(/\^\{\}$/, ""))
    .filter((tag) => parse(tag));
  if (tags.length) return tags.sort(compare).at(-1).slice(1);
  return `${ref || "build"}-${sha.slice(0, 7)}`;
}

/** Reads Vercel's build variables and asks GitHub for tags. Never fails the build. */
export function lookupAppVersion(env = process.env) {
  const sha = env.VERCEL_GIT_COMMIT_SHA;
  const ref = env.VERCEL_GIT_COMMIT_REF;
  let lsRemote = "";
  if (sha && env.VERCEL_GIT_REPO_OWNER && env.VERCEL_GIT_REPO_SLUG) {
    const url = `https://github.com/${env.VERCEL_GIT_REPO_OWNER}/${env.VERCEL_GIT_REPO_SLUG}.git`;
    try {
      lsRemote = execFileSync("git", ["ls-remote", "--tags", url], {
        encoding: "utf8",
        timeout: 15_000,
        env: { ...env, GIT_TERMINAL_PROMPT: "0" },
      });
      console.log(`Read ${lsRemote.split("\n").filter(Boolean).length} tags from ${url}.`);
    } catch (e) {
      console.warn(`Couldn't read tags from ${url}; reporting the branch and commit instead. ${e.message}`);
    }
  } else if (sha) {
    console.warn("VERCEL_GIT_REPO_OWNER/SLUG aren't set, so tags can't be read; reporting the branch and commit.");
  }
  return versionFor({ sha, ref, lsRemote });
}
