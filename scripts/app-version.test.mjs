import { expect, test } from "vitest";
import { versionFor } from "./app-version.mjs";

const SHA = "c8c9f08d02e7dead12ac2bdaf9a665097f19e67b";
const OTHER = "fd5bcaf869cb7c389f4966611bfc827a1060e43f";

test("a release build reports its tag, without the v", () => {
  const lsRemote = `${OTHER}\trefs/tags/v0.8.0\n${SHA}\trefs/tags/v1.0.0-beta.1\n`;
  expect(versionFor({ sha: SHA, ref: "production", lsRemote })).toBe("1.0.0-beta.1");
});

test("with several tags on one commit, the newest wins", () => {
  const lsRemote = [`${SHA}\trefs/tags/v1.0.0-rc.1`, `${SHA}\trefs/tags/v1.0.0`, `${SHA}\trefs/tags/v1.0.0-beta.2`].join("\n");
  expect(versionFor({ sha: SHA, ref: "production", lsRemote })).toBe("1.0.0");
});

test("annotated tags (^{} lines) and non-version tags are handled", () => {
  const lsRemote = `aaaa\trefs/tags/v1.1.0\n${SHA}\trefs/tags/v1.1.0^{}\n${SHA}\trefs/tags/nightly\n`;
  expect(versionFor({ sha: SHA, ref: "production", lsRemote })).toBe("1.1.0");
});

test("staging and previews have no tag, so they report branch and short commit", () => {
  expect(versionFor({ sha: SHA, ref: "main", lsRemote: `${OTHER}\trefs/tags/v1.0.0-beta.1` })).toBe("main-c8c9f08");
  expect(versionFor({ sha: SHA, ref: undefined })).toBe("build-c8c9f08");
});

test("outside Vercel there is no commit, so it reports dev", () => {
  expect(versionFor({ sha: undefined, ref: undefined })).toBe("dev");
});
