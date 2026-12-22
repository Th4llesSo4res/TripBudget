import cars from "../src/data/vehicles.json" with { type: "json" };
import { writeFileSync } from "node:fs";
writeFileSync(
  "supabase/seed.sql",
  cars
    .map(
      (v) =>
        "insert into public.vehicles(id,specs) values ('" +
        v.id +
        "','" +
        JSON.stringify(v).replaceAll("'", "''") +
        "') on conflict(id) do update set specs=excluded.specs;",
    )
    .join("\n"),
);
