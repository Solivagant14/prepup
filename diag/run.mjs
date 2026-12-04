// One-off diagnostic: why does postgres.js v4 hang through Supabase's transaction pooler?
// Runs read-only queries the way PrepUp does (drizzle, prepare:false, max:1). Never prints the URL.
import net from "node:net";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { pgTable, uuid, boolean } from "drizzle-orm/pg-core";
import { count, eq, sql } from "drizzle-orm";

const [, , rawUrl, label, mode] = process.argv; // mode: default | onread-off | trace | pipeline1 | pipeline1-trace
const workspaces = pgTable("workspaces", { id: uuid("id"), personal: boolean("personal") });
const topics = pgTable("topics", { id: uuid("id") });
const out = (s) => process.stdout.write(s + "\n");

// A transparent TCP proxy that logs each Postgres message (type and size only, plus the SQL of Parse).
async function tracingProxy(target) {
  const t0 = Date.now(), lines = [];
  const at = () => String(Date.now() - t0).padStart(6) + "ms";
  const C = { P: "Parse", B: "Bind", D: "Describe", E: "Execute", S: "Sync", H: "Flush", Q: "Query", C: "Close", X: "Terminate", p: "Password" };
  const S = { R: "Auth", S: "ParamStatus", K: "BackendKey", Z: "ReadyForQuery", "1": "ParseComplete", "2": "BindComplete", "3": "CloseComplete", t: "ParamDescription", T: "RowDescription", n: "NoData", D: "DataRow", C: "CommandComplete", E: "ERROR", N: "Notice", s: "PortalSuspended", I: "EmptyQuery" };
  function reader(dir, startup) {
    let buf = Buffer.alloc(0), first = startup;
    return (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      for (;;) {
        if (first) { if (buf.length < 4) return; const len = buf.readInt32BE(0); if (buf.length < len) return; lines.push(`${at()} ${dir} Startup`); buf = buf.subarray(len); first = false; continue; }
        if (buf.length < 5) return;
        const type = String.fromCharCode(buf[0]), len = buf.readInt32BE(1);
        if (buf.length < len + 1) return;
        const body = buf.subarray(5, len + 1);
        let extra = "";
        if (dir === "C→S" && type === "P") { const name = body.toString("utf8", 0, body.indexOf(0)); const q = body.toString("utf8", body.indexOf(0) + 1, body.indexOf(0, body.indexOf(0) + 1)); extra = ` stmt="${name}" sql="${q.slice(0, 70)}"`; }
        if (dir === "C→S" && type === "D") extra = ` ${String.fromCharCode(body[0])}`;
        if (dir === "S→C" && type === "Z") extra = ` status=${String.fromCharCode(body[0])}`;
        if (dir === "S→C" && type === "E") extra = " " + body.toString("utf8").replace(/\0/g, " | ").slice(0, 160);
        if (!(dir === "S→C" && type === "S")) lines.push(`${at()} ${dir} ${(dir === "C→S" ? C : S)[type] ?? type}${extra}`);
        buf = buf.subarray(len + 1);
      }
    };
  }
  const server = net.createServer((client) => {
    const up = net.connect(target.port, target.host);
    const c2s = reader("C→S", true), s2c = reader("S→C", false);
    client.on("data", (d) => { c2s(d); up.write(d); });
    up.on("data", (d) => { s2c(d); client.write(d); });
    client.on("close", () => up.destroy()); up.on("close", () => client.destroy());
    client.on("error", () => {}); up.on("error", () => {});
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { port: server.address().port, lines, close: () => server.close() };
}

const tests = {
  one_plain: (db) => db.execute(sql`select 1 as x`),
  one_bool_param: (db) => db.select({ n: count() }).from(workspaces).where(eq(workspaces.personal, true)),
  trio_sequential: async (db) => {
    await db.select({ n: count() }).from(workspaces).where(eq(workspaces.personal, true));
    await db.select({ n: count() }).from(topics);
    await db.execute(sql`select pg_database_size(current_database()) as bytes`);
  },
  trio_concurrent: (db) => Promise.all([
    db.select({ n: count() }).from(workspaces).where(eq(workspaces.personal, true)),
    db.select({ n: count() }).from(topics),
    db.execute(sql`select pg_database_size(current_database()) as bytes`),
  ]),
};

for (const [name, fn] of Object.entries(tests)) {
  const u = new URL(rawUrl);
  let proxy = null;
  if (mode.endsWith("trace")) { proxy = await tracingProxy({ host: u.hostname, port: Number(u.port) }); u.hostname = "127.0.0.1"; u.port = String(proxy.port); }
  const opts = { prepare: false, max: 1, connect_timeout: 10, idle_timeout: 1 };
  if (mode === "onread-off") opts.onread = false;
  if (mode.startsWith("pipeline1")) opts.max_pipeline = 1;
  const client = postgres(u.toString(), opts);
  const db = drizzle(client);
  // First call opens the connection (cold); then 5 more on the same connection (warm).
  const timed = async () => { const t = Date.now(); await Promise.race([fn(db), new Promise((_, r) => setTimeout(() => r(new Error("HANG (no answer in 12s)")), 12000))]); return Date.now() - t; };
  let result;
  try {
    const cold = await timed();
    const warm = [];
    if (!mode.endsWith("trace")) for (let i = 0; i < 5; i++) warm.push(await timed());
    warm.sort((a, b) => a - b);
    result = `ok  cold ${String(cold).padStart(5)}ms` + (warm.length ? `  warm median ${String(warm[2]).padStart(4)}ms` : "");
  } catch (e) { result = `FAIL ${e.message}`; }
  out(`${label.padEnd(30)} ${name.padEnd(16)} ${result}`);
  if (proxy) { out(proxy.lines.map((l) => "    " + l).join("\n")); }
  await Promise.race([client.end({ timeout: 1 }), new Promise((r) => setTimeout(r, 2000))]);
  proxy?.close();
}
process.exit(0);
