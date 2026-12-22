import { parsePlaces, parseRoute, type Place } from "../services/routes";
const cache = new Map<string, unknown>();
let queue = Promise.resolve();
async function query(url: string, signal: AbortSignal) {
  if (cache.has(url)) return cache.get(url);
  const ahead = queue;
  let release!: () => void;
  queue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await ahead;
  try {
    signal.throwIfAborted();
    const res = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
      referrerPolicy: "strict-origin-when-cross-origin",
    });
    if (!res.ok)
      throw Error(
        "Serviço de mapas indisponível. Tente mais tarde ou informe os quilômetros manualmente.",
      );
    const data: unknown = await res.json();
    if (cache.size >= 40) cache.delete(cache.keys().next().value!);
    cache.set(url, data);
    return data;
  } finally {
    setTimeout(release, 1100);
  }
}
export async function lookup(q: string, signal: AbortSignal) {
  const endpoint =
    import.meta.env.VITE_PHOTON_URL || "https://photon.komoot.io/api/";
  const params = new URLSearchParams({
    q: q.trim(),
    limit: "5",
    lat: "-15.78",
    lon: "-47.93",
  });
  return parsePlaces(await query(endpoint + "?" + params, signal));
}
export async function drive(
  points: Place[],
  destination: number,
  signal: AbortSignal,
) {
  const endpoint =
    import.meta.env.VITE_ROUTER_URL ||
    "https://routing.openstreetmap.de/routed-car/route/v1/driving/";
  const path = points.map(({ pos: [lat, lon] }) => lon + "," + lat).join(";");
  return parseRoute(
    await query(
      endpoint + path + "?overview=simplified&geometries=geojson",
      signal,
    ),
    points,
    destination,
  );
}
