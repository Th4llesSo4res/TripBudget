import {
  citiesFor,
  carregarMunicipios,
  type ApiMunicipios,
} from "../services/cities";
import { fuelKm } from "../services/math";
import { tourKm } from "../services/agenda";
import { useEffect, useRef, useState } from "react";
import {
  MapPin,
  Search,
  Plus,
  X,
  Check,
  Route,
  Navigation,
  Clock3,
  Fuel,
  Map as MapIcon,
} from "lucide-react";
import type { Trip } from "../types/model";
import {
  type Journey,
  type Place,
  type Position,
  applyRoute,
  minutes,
  navigation,
} from "../services/routes";
import { drive, lookup } from "../repositories/mapApi";
import { TravelMap } from "../components/TravelMap";
import { calculate, distance } from "../services/math";
import { br, fmt } from "../utils/format";
type Stop = { name: string; pos?: Position };
export function Routes({
  t,
  update,
  manual,
}: {
  t: Trip;
  update: (a: Trip) => void;
  manual: () => void;
}) {
  const [api, load] = useState<ApiMunicipios>();
  const [active, focusCity] = useState(-1);
  useEffect(() => {
    carregarMunicipios()
      .then(load)
      .catch(() => {});
  }, []);
  const original = t.route;
  const [editing, edit] = useState(!original);
  const [round, toggle] = useState(
    original ? original.destination < original.points.length - 1 : true,
  );
  const [stops, set] = useState<Stop[]>(() =>
    original
      ? original.points.slice(0, round ? -1 : undefined)
      : [{ name: t.from }, { name: t.to }],
  );
  const [dest, turn] = useState(original?.destination ?? 1);
  const [route, draw] = useState(original),
    [busy, loading] = useState(false),
    [err, warn] = useState(""),
    [next, stage] = useState(1);
  const [picker, mark] = useState(-1),
    [focus, zoom] = useState<Place>(),
    [choices, list] = useState<{ i: number; places: Place[] }>();
  const indexPending = useRef(false);
  async function resume(i: number, p: Place) {
    const resolved = stops.slice();
    resolved[i] = p;
    await run(undefined, resolved);
  }
  const request = useRef<AbortController | null>(null),
    panel = useRef<HTMLDivElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  function change(items: Stop[]) {
    request.current?.abort();
    loading(false);
    set(items);
    draw(undefined);
    zoom(undefined);
    list(undefined);
    warn("");
    mark(-1);
    stage(1);
  }
  function replace(i: number, s: Stop) {
    const items = stops.slice();
    items[i] = s;
    change(items);
  }
  function select(i: number, p: Place) {
    replace(i, p);
    zoom(p);
  }
  function insert(i: number) {
    const a = stops.slice();
    a.splice(i, 0, { name: "" });
    if (i <= dest) turn(dest + 1);
    change(a);
  }
  function remove(i: number) {
    if (i < dest) turn(dest - 1);
    change(stops.filter((_, j) => i !== j));
  }
  function label(i: number) {
    return i === 0
      ? "Origem"
      : i === dest
        ? "Destino"
        : i < dest
          ? "Parada na ida"
          : "Parada na volta";
  }
  async function run(index?: number, current = stops) {
    indexPending.current = index === undefined;
    request.current?.abort();
    const c = new AbortController();
    request.current = c;
    focusCity(-1);
    loading(true);
    warn("");
    list(undefined);
    mark(-1);
    let routing = false;
    try {
      const items = current.slice();
      for (const [i, s] of items.entries()) {
        if (index !== undefined ? i !== index : !!s.pos) continue;
        if (s.name.trim().length < 2)
          throw Error(
            "Preencha " +
              label(i).toLowerCase() +
              " ou marque o ponto no mapa.",
          );
        const cities = citiesFor(s.name, api);
        const found =
          index === undefined && cities.length
            ? cities
            : await lookup(s.name, c.signal);
        if (c.signal.aborted) return;
        if (!found.length)
          throw Error(
            "Lugar não encontrado. Acrescente a cidade e o estado ou marque no mapa.",
          );
        if (index !== undefined || found.length > 1) {
          list({ i, places: found });
          return;
        }
        items[i] = found[0];
        set([...items]);
      }
      const points = items.map((x) => ({ name: x.name, pos: x.pos! }));
      if (round) points.push(points[0]);
      routing = true;
      const result = await drive(points, dest, c.signal);
      if (c.signal.aborted) return;
      draw(result);
      zoom(undefined);
      stage(1);
      if (window.innerWidth <= 850)
        requestAnimationFrame(() =>
          panel.current?.scrollIntoView({ block: "start" }),
        );
    } catch (e) {
      if (!c.signal.aborted)
        warn(
          e instanceof Error &&
            /^(Sem trajeto|Preencha|Lugar|Serviço)/.test(e.message)
            ? e.message
            : routing
              ? "Falha ao calcular o trajeto. Confira a conexão e tente novamente ou informe a distância manual."
              : "Falha na busca do endereço. Selecione uma cidade na lista ou marque o ponto no mapa.",
        );
    } finally {
      if (!c.signal.aborted) loading(false);
    }
  }
  const saved =
    route === original || JSON.stringify(route) === JSON.stringify(original);
  const draft = route ? applyRoute(t, route) : undefined,
    r = draft && calculate(draft);
  const links = route && navigation(route, next);
  const mainKm = draft ? draft.out + draft.back : 0;
  return (
    <div className="itinerary">
      {original && (
        <button className="mobile toggleEditor" onClick={() => edit(!editing)}>
          {editing ? "Ver mapa" : "Editar percurso"}
        </button>
      )}
      <section className={"stops " + (!editing ? "hideStops" : "")}>
        <div className="row">
          <h2>Meu percurso</h2>
          <button className="green" onClick={manual}>
            Distância manual
          </button>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={round}
            disabled={!round && stops.length > 4}
            onChange={() => {
              if (
                round &&
                stops.length > dest + 1 &&
                !confirm("Remover as paradas de volta?")
              )
                return;
              change(stops.slice(0, dest + 1));
              toggle(!round);
            }}
          />
          Voltar à origem
        </label>
        {stops.map((s, i) => (
          <div className="stop" key={i}>
            <label htmlFor={"place" + i}>
              <i>{String.fromCharCode(65 + i)}</i>
              {label(i)}
              {s.pos && <Check className="green" />}
            </label>
            <div className="stopTools">
              <input
                id={"place" + i}
                maxLength={150}
                placeholder="Cidade, endereço ou local"
                value={s.name}
                autoComplete="off"
                onFocus={() => focusCity(i)}
                onBlur={() => focusCity(-1)}
                onChange={(e) => {
                  focusCity(i);
                  replace(i, { name: e.target.value });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") run(i);
                }}
              />
              <button
                title={"Buscar " + label(i)}
                aria-label={"Buscar " + label(i)}
                disabled={busy}
                onClick={() => run(i)}
              >
                <Search />
              </button>
              <button
                title="Marcar no mapa"
                aria-label={"Marcar " + label(i)}
                aria-pressed={picker === i}
                onClick={() => {
                  mark(picker === i ? -1 : i);
                  list(undefined);
                  panel.current?.scrollIntoView({ block: "nearest" });
                }}
                disabled={busy}
              >
                <MapPin />
              </button>
              {i !== 0 && i !== dest && (
                <button aria-label="Remover parada" onClick={() => remove(i)}>
                  <X />
                </button>
              )}
            </div>
            {active === i && !s.pos && !choices && !busy && (
              <div className="places cityStops">
                {citiesFor(s.name, api).map((p) => (
                  <button
                    key={p.name}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      focusCity(-1);
                      select(i, p);
                      if (stops.every((s, j) => j === i || !!s.pos))
                        void resume(i, p);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            {choices?.i === i && (
              <div className="places">
                <small>Confirme o local</small>
                {choices.places.map((p) => (
                  <button
                    key={p.pos.join()}
                    onClick={() => {
                      select(i, p);
                      if (indexPending.current) void resume(i, p);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {round && (
          <small className="return">
            Retorno a {stops[0].name || "origem"}
          </small>
        )}
        {stops.length + (round ? 1 : 0) < 5 ? (
          <div className="addStop">
            <button onClick={() => insert(dest)}>
              <Plus />
              Parada na ida
            </button>
            {round && (
              <button onClick={() => insert(stops.length)}>
                <Plus />
                Na volta
              </button>
            )}
          </div>
        ) : (
          <small>Limite de cinco pontos, incluindo o retorno.</small>
        )}
        <button className="primary" disabled={busy} onClick={() => run()}>
          <Route />
          {busy ? "Consultando…" : route ? "Recalcular rota" : "Calcular rota"}
        </button>
        {err && (
          <p className="warn" role="alert">
            {err}
          </p>
        )}
        {route && !saved && (
          <button className="saveRoute" onClick={() => update(draft!)}>
            <Check />
            Salvar rota na viagem
          </button>
        )}
        {route && saved && <p className="green">Rota salva nesta viagem</p>}
        {!route && original && (
          <button
            onClick={() => {
              change(
                original.points.slice(
                  0,
                  original.destination < original.points.length - 1
                    ? -1
                    : undefined,
                ),
              );
              turn(original.destination);
              toggle(original.destination < original.points.length - 1);
              draw(original);
            }}
          >
            Restaurar rota salva
          </button>
        )}
        <small className="disclosure">
          A busca envia o texto ao Photon e o cálculo envia os pontos ao OSRM.
          Evite dados privados. A posição ao vivo fica só nesta tela.
        </small>
      </section>
      <div className="mapColumn" ref={panel}>
        {picker >= 0 && (
          <button className="pickNote" onClick={() => mark(-1)}>
            Toque no mapa para definir {label(picker).toLowerCase()} · Cancelar
          </button>
        )}
        <TravelMap
          route={route}
          focus={focus}
          onPick={
            picker < 0
              ? undefined
              : (pos) =>
                  select(picker, {
                    name: pos.map((n) => n.toFixed(5)).join(", "),
                    pos,
                  })
          }
        />
        {route && draft && links ? (
          <section className="tripResult">
            <div className="routeMetrics">
              <div>
                <small>
                  <Route />
                  Percurso
                </small>
                <strong>{fmt(mainKm)} km</strong>
              </div>
              <div>
                <small>
                  <Clock3 />
                  Ao volante
                </small>
                <strong>
                  {minutes(route.legs.reduce((n, l) => n + l.seconds, 0))}
                </strong>
              </div>
              <div>
                <small>
                  <Fuel />
                  {t.fuel.kind}
                </small>
                <strong>{r ? br(r.cost) : "A configurar"}</strong>
              </div>
            </div>
            {!saved && (
              <button
                className="mobile saveRoute"
                onClick={() => update(draft!)}
              >
                <Check />
                Salvar rota na viagem
              </button>
            )}
            <p>
              {!saved ? "Prévia · Salvar substitui os km da viagem. " : ""}
              Sem trânsito ao vivo ou tempo de parada.{" "}
              {t.more + t.fuel.extra + tourKm(t) > 0
                ? "Combustível para " +
                  fmt(fuelKm(draft)) +
                  " km com adicionais. "
                : ""}
              {!r ? "Confira preço, consumo e km urbanos em Combustível." : ""}
            </p>
            {route.legs.map((l, i) => (
              <div key={i} className="leg">
                <span>
                  {route.points[i].name} → {route.points[i + 1].name}
                </span>
                <b>
                  {fmt(l.km)} km · {minutes(l.seconds)}
                </b>
              </div>
            ))}
            <label>
              Destino no Waze
              <select value={next} onChange={(e) => stage(+e.target.value)}>
                {route.points.slice(1).map((p, i) => (
                  <option key={i} value={i + 1}>
                    {i + 1}. {p.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="navLinks">
              <a href={links.google} target="_blank" rel="noopener noreferrer">
                <MapIcon />
                Google Maps
              </a>
              <a href={links.waze} target="_blank" rel="noopener noreferrer">
                <Navigation />
                Waze
              </a>
            </div>
            <small>
              Google Maps recebe o percurso completo. Waze abre um destino por
              vez. Ambos podem sugerir outros caminhos.
            </small>
          </section>
        ) : (
          <section>
            <h2>Trace seu caminho</h2>
            <p>
              Use a lupa para escolher um lugar ou o marcador para indicar um
              ponto no mapa. Depois, calcule a rota e confira a estimativa antes
              de salvar.
            </p>
          </section>
        )}
        <small>Roteamento OSRM · FOSSGIS · © OpenStreetMap</small>
      </div>
    </div>
  );
}
