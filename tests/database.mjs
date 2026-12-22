import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { sample, empty } from "../src/data/start.ts";
import { applyRoute, routeSchema } from "../src/services/routes.ts";
import fixture from "../src/data/demo-route.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
test("migração, CRUD, isolamento e conflitos no PostgreSQL", async () => {
  const db = new PGlite(),
    a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    d = sample();
  try {
    await db.exec(
      `create role anon;create role authenticated;create schema auth; create table auth.users(id uuid primary key);insert into auth.users values ('${a}'),('${b}');create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;grant usage on schema auth to authenticated;`,
    );
    for (const s of ["migrations/001_initial", "seed"])
      await db.exec(readFileSync("supabase/" + s + ".sql", "utf8"));
    const put = (body, n, id) =>
      db.query("select public.save_budget($1,$2,$3)", [
        JSON.stringify(body),
        n,
        id,
      ]);
    const rows = async (tbl) => (await db.query("select * from " + tbl)).rows;
    await db.exec(`set role authenticated;set test.uid='${a}'`);
    d.trips[0] = applyRoute(d.trips[0], routeSchema.parse(fixture));
    const visit = {
      id: crypto.randomUUID(),
      name: "Passeio",
      day: "2026-12-25",
      kind: "Atrativo",
      until: "2026-12-25",
      time: "09:00",
      endTime: "",
      address: "",
      status: "Planejado",
      price: 0,
      plan: "",
      note: "",
      url: "",
      photo: "",
    };
    d.trips[0].agenda = [visit];
    await put(d, 0, a);
    assert.deepEqual((await rows("trips"))[0].details.agenda, [visit]);
    assert.deepEqual((await rows("budgets"))[0].body.trips[0].agenda, [visit]);
    assert.deepEqual((await rows("trips"))[0].details.route, fixture);
    assert.deepEqual((await rows("budgets"))[0].body.trips[0].route, fixture);
    assert.equal((await rows("expenses")).length, 4);
    d.trips[0].name = "Alterada";
    await put(d, 1, a);
    assert.equal((await rows("trips"))[0].details.name, "Alterada");
    await assert.rejects(put(empty, 1, a));
    await db.exec(`set test.uid='${b}'`);
    for (const tbl of [
      "budgets",
      "trips",
      "expenses",
      "planned_expenses",
      "expense_categories",
      "fuel_calculations",
    ])
      assert.equal((await rows(tbl)).length, 0);
    await assert.rejects(put(empty, 2, a));
    await assert.rejects(db.exec("delete from public.trips"));
    await put(d, 0, b);
    await put(empty, 1, b);
    assert.equal((await rows("trips")).length, 0);
    await db.exec(`set test.uid='${a}'`);
    assert.equal((await rows("trips")).length, 1);
    await db.exec("set role anon");
    assert.equal((await rows("vehicles")).length, 28);
    await assert.rejects(db.exec("delete from vehicles"));
    await assert.rejects(rows("budgets"));
  } finally {
    await db.close();
  }
});
