import { expect, test } from "vitest";
import { nextVersion } from "./next-version.mjs";

test("the first beta of 1.0.0, from no tags at all", () => {
  expect(nextVersion([], "major", "beta")).toBe("v1.0.0-beta.1");
});

test("an open line continues whatever the bump, then finishes as stable", () => {
  const tags = ["v1.0.0-beta.1"];
  expect(nextVersion(tags, "minor", "beta")).toBe("v1.0.0-beta.2");
  expect(nextVersion([...tags, "v1.0.0-beta.2"], "patch", "rc")).toBe("v1.0.0-rc.1");
  expect(nextVersion([...tags, "v1.0.0-rc.1"], "minor", "none")).toBe("v1.0.0");
});

test("a line can't step back from rc to beta", () => {
  expect(() => nextVersion(["v1.0.0-beta.1", "v1.0.0-rc.1"], "major", "beta")).toThrow(/already at rc/);
});

test("after a stable release, bumps reset the numbers to their right", () => {
  const tags = ["v1.0.0-beta.1", "v1.0.0-rc.1", "v1.0.0"];
  expect(nextVersion(tags, "patch")).toBe("v1.0.1");
  expect(nextVersion([...tags, "v1.0.1"], "minor")).toBe("v1.1.0");
  expect(nextVersion([...tags, "v1.0.1", "v1.1.0"], "major")).toBe("v2.0.0");
  expect(nextVersion(tags, "minor", "beta")).toBe("v1.1.0-beta.1");
});

test("compares numbers, not text: v1.10.0 is newer than v1.9.0", () => {
  expect(nextVersion(["v1.9.0", "v1.10.0"], "patch")).toBe("v1.10.1");
});

test("ignores tags that aren't versions, and rejects unknown inputs", () => {
  expect(nextVersion(["nightly", "v0.8.0", "release-candidate"], "major", "beta")).toBe("v1.0.0-beta.1");
  expect(() => nextVersion([], "huge")).toThrow(/Unknown bump/);
  expect(() => nextVersion([], "major", "gamma")).toThrow(/Unknown stage/);
});
