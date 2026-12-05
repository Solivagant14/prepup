import { describe, expect, it } from "vitest";
import { CONNECTION_OPTIONS } from "../src/client.js";

describe("database connection options", () => {
  // Supabase's transaction pooler drops queries sent before the previous one has
  // finished, which hung every request that ran queries in parallel (see client.ts).
  it("never pipelines queries, and never prepares statements", () => {
    expect(CONNECTION_OPTIONS).toEqual({ prepare: false, max_pipeline: 1 });
  });
});
