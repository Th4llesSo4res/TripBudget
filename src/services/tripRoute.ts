import { key, type Journey, type Place } from "./routes.ts";
export function itinerary(
  from: Place,
  to: Place,
  round: boolean,
  original?: Journey,
) {
  if (key(from) === key(to))
    throw Error("Escolha pontos diferentes para a origem e o destino.");
  const destination = original?.destination ?? 1;
  const outbound = original?.points.slice(1, destination) ?? [];
  const inbound =
    round && original ? original.points.slice(destination + 1, -1) : [];
  const points = [from, ...outbound, to, ...inbound, ...(round ? [from] : [])];
  if (points.length > 5)
    throw Error("Ajuste as paradas em Mapa e Rotas antes de incluir a volta.");
  return { points, destination };
}
export function routeSummary(route: Journey) {
  const km = (start: number, end?: number) =>
    Math.round(
      route.legs.slice(start, end).reduce((s, l) => s + l.km, 0) * 100,
    ) / 100;
  return {
    out: km(0, route.destination),
    back: km(route.destination),
    seconds: route.legs.reduce((s, l) => s + l.seconds, 0),
  };
}
