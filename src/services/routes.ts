import { z } from "zod";
import type { Trip } from "../types/model.ts";
const coord = z.tuple([
  z.number().min(-85).max(85),
  z.number().min(-180).max(180),
]);
const point = z.strictObject({
  name: z.string().trim().min(1).max(150),
  pos: coord,
});
export const routeSchema = z
  .strictObject({
    points: z.array(point).min(2).max(26),
    destination: z.int().min(1).max(25),
    line: z.array(coord).min(2).max(30000),
    legs: z
      .array(
        z.strictObject({
          km: z.number().positive().max(100000),
          seconds: z.number().min(0).max(1e7),
        }),
      )
      .min(1)
      .max(25),
  })
  .refine(
    (r) =>
      r.legs.length === r.points.length - 1 &&
      r.destination < r.points.length &&
      (r.destination === r.points.length - 1 ||
        key(r.points[0]) === key(r.points.at(-1)!)),
  );
export type Journey = z.infer<typeof routeSchema>;
export type Place = z.infer<typeof point>;
export type Position = Place["pos"];
export const key = (p: Place) => p.pos.join(",");
export function minutes(seconds: number) {
  const m = Math.max(1, Math.round(seconds / 60));
  return m >= 60
    ? Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "min"
    : m + " min";
}
export function applyRoute(t: Trip, r: Journey): Trip {
  const total = (start: number, end?: number) =>
    Math.round(r.legs.slice(start, end).reduce((n, x) => n + x.km, 0) * 100) /
    100;
  const back = total(r.destination);
  return {
    ...t,
    pendingMap: false,
    from: r.points[0].name,
    to: r.points[r.destination].name,
    mode: back ? "Trechos diferentes" : "Total manual",
    out: total(0, r.destination),
    back,
    route: r,
  };
}
export function navigation(r: Journey, next: number) {
  const params = new URLSearchParams({
    api: "1",
    travelmode: "driving",
    origin: key(r.points[0]),
    destination: key(r.points.at(-1)!),
  });
  if (r.points.length > 2)
    params.set("waypoints", r.points.slice(1, -1).map(key).join("|"));
  return {
    google: "https://www.google.com/maps/dir/?" + params,
    waze:
      "https://www.waze.com/ul?ll=" +
      encodeURIComponent(key(r.points[next] ?? r.points[1])) +
      "&navigate=yes",
  };
}
export function parseRoute(
  data: unknown,
  points: Place[],
  destination: number,
) {
  const result = z
    .object({
      routes: z.array(
        z.object({
          geometry: z.object({
            coordinates: z.array(z.tuple([z.number(), z.number()])),
          }),
          legs: z.array(
            z.object({ duration: z.number(), distance: z.number() }),
          ),
        }),
      ),
    })
    .safeParse(data);
  const r = result.success && result.data.routes[0];
  if (!r || r.legs.some((l) => l.distance < 10))
    throw Error(
      "Sem trajeto de carro. Confira se os pontos são diferentes e próximos de ruas.",
    );
  return routeSchema.parse({
    points,
    destination,
    line: r.geometry.coordinates.map(([lon, lat]) => [lat, lon]),
    legs: r.legs.map((x) => ({ km: x.distance / 1000, seconds: x.duration })),
  });
}
export function parsePlaces(data: unknown): Place[] {
  const features = z
    .object({
      features: z.array(
        z.object({
          properties: z.record(z.string(), z.unknown()),
          geometry: z.object({ coordinates: z.array(z.number()) }),
        }),
      ),
    })
    .parse(data).features;
  const results = new Map<string, Place>();
  for (const { properties: p, geometry: g } of features) {
    const name = [
      ...new Set(
        [
          p.name,
          p.street,
          p.housenumber,
          p.city,
          p.state,
          p.countrycode === "BR" ? "" : p.country,
        ].filter((x) => typeof x === "string" && x),
      ),
    ]
      .join(", ")
      .slice(0, 150);
    const v = point.safeParse({
      name,
      pos: [g.coordinates[1], g.coordinates[0]],
    });
    if (v.success && !results.has(key(v.data)))
      results.set(key(v.data), v.data);
  }
  return [...results.values()];
}
