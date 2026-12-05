/**
 * The version this build reports: the release tag on production ("1.0.0-beta.2"),
 * branch and commit on staging and previews ("main-c8c9f08"), "dev" locally.
 * scripts/build-vercel.mjs bakes APP_VERSION in at build time.
 */
export function appVersion(): string {
  return process.env.APP_VERSION || "dev";
}
