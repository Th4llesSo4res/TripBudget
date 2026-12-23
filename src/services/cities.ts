import { carregarMunicipios, type ApiMunicipios } from "municipios-brasil";
import type { Place } from "./routes.ts";
export { carregarMunicipios, type ApiMunicipios };
export function citiesFor(value: string, api?: ApiMunicipios): Place[] {
  const query = value.trim().split(",")[0].trim();
  const cities: Place[] =
    query.length >= 2 && api
      ? api
          .buscar(query)
          .filter(
            (c) =>
              !value.includes(",") ||
              c.uf.startsWith(value.split(",")[1].trim().toUpperCase()),
          )
          .slice(0, 6)
          .map((c) => ({
            name: c.nome + ", " + c.uf,
            pos: [c.latitude, c.longitude],
          }))
      : [];
  return cities;
}
