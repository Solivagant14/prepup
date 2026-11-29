#!/usr/bin/env node
// Flags migration statements that can break the code already running in
// production. PrepUp migrates the database *before* deploying new code, so every
// migration must work with both the old and the new code ("expand, then
// contract"). Adding tables, columns and indexes is safe. Removing or tightening
// something the old code may still use is not, and belongs in a later release.
//
// Usage: node scripts/check-migrations.mjs <file.sql>...
// Exits 1 and lists each risky statement if any file has one.

import { readFileSync } from "node:fs";
import { basename } from "node:path";

/** Each rule: a pattern on one statement, and why it is risky. */
const RULES = [
  [/\bDROP\s+(TABLE|COLUMN|INDEX|CONSTRAINT|TYPE|SCHEMA|VIEW|FUNCTION)\b/i, "removes something old code may still use"],
  [/\bRENAME\b/i, "renames something old code refers to by its old name"],
  [/\bSET\s+NOT\s+NULL\b/i, "old code may still write NULL here"],
  [/\bALTER\s+COLUMN\s+\S+\s+(SET\s+DATA\s+)?TYPE\b/i, "changes a column type old code relies on"],
  [/\bTRUNCATE\b/i, "deletes data"],
  [/\bDELETE\s+FROM\b/i, "deletes data"],
];

/** Tightening a table that already exists: fine for a table created in the same file. */
const EXISTING_TABLE_RULES = [
  [/\bADD\s+CONSTRAINT\b/i, "adds a rule old code may break (check, unique or foreign key)"],
  [/\bADD\s+COLUMN\b(?![^;]*\bDEFAULT\b)[^;]*\bNOT\s+NULL\b/i, "adds a required column old code won't fill"],
];

const UNIQUE_INDEX = /\bCREATE\s+UNIQUE\s+INDEX\b[^;]*\bON\s+"?(?:public"?\.)?"?(\w+)"?/i;

function tableOf(statement) {
  const m = statement.match(/\bALTER\s+TABLE\s+(?:ONLY\s+)?"?(?:public"?\.)?"?(\w+)"?/i);
  return m?.[1];
}

export function findRisks(sql) {
  const statements = sql
    .split(/-->\s*statement-breakpoint|;\s*$/m)
    .map((s) => s.replace(/--[^\n]*$/gm, "").trim())
    .filter(Boolean);

  const created = new Set(
    [...sql.matchAll(/\bCREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"?(?:public"?\.)?"?(\w+)"?/gi)].map((m) => m[1]),
  );

  const risks = [];
  for (const statement of statements) {
    const oneLine = statement.replace(/\s+/g, " ").slice(0, 160);
    for (const [pattern, why] of RULES) {
      if (pattern.test(statement)) risks.push({ statement: oneLine, why });
    }
    const table = tableOf(statement);
    if (table && !created.has(table)) {
      for (const [pattern, why] of EXISTING_TABLE_RULES) {
        if (pattern.test(statement)) risks.push({ statement: oneLine, why });
      }
    }
    const unique = statement.match(UNIQUE_INDEX);
    if (unique && !created.has(unique[1])) {
      risks.push({ statement: oneLine, why: "a unique index on existing data can fail, or reject writes old code makes" });
    }
  }
  return risks;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2);
  let found = 0;
  for (const file of files) {
    for (const risk of findRisks(readFileSync(file, "utf8"))) {
      found++;
      console.log(`${basename(file)}: ${risk.why}\n    ${risk.statement}`);
    }
  }
  if (found) {
    console.log(
      `\n${found} statement(s) may break the code running in production.\n` +
        "Split the change: ship the additive part now and the removal in a later release.\n" +
        'If you have planned the release order (see docs/releasing.md), add the "breaking-migration" label.',
    );
    process.exit(1);
  }
  console.log(files.length ? "Migrations are additive." : "No new migrations.");
}
