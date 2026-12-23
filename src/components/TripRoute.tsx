import { useEffect, useId, useRef, useState } from "react";
import { LocateFixed, Search, MapPinned } from "lucide-react";
import {
  citiesFor,
  carregarMunicipios,
  type ApiMunicipios,
} from "../services/cities";
import { drive, lookup } from "../repositories/mapApi";
import { type Place, type Journey, minutes } from "../services/routes";
import { itinerary, routeSummary } from "../services/tripRoute";
import { fmt } from "../utils/format";
import { TravelMap } from "./TravelMap";
import "./tripRoute.css";

function City({
  label,
  value,
  selected,
  change,
  api,
}: {
  label: string;
  value: string;
  selected?: Place;
  change: (s: string, p?: Place) => void;
  api?: ApiMunicipios;
}) {
  const [focus, show] = useState(false),
    [idx, highlight] = useState(-1),
    [remote, results] = useState<Place[]>([]),
    [notice, info] = useState("");
  const request = useRef<AbortController | null>(null);
  const id = useId();
  useEffect(() => () => request.current?.abort(), []);
  const cities = citiesFor(value, api);
  const list = remote.length ? remote : cities;
  const open = focus && (!selected || !!remote.length) && !!list.length;
  function update(s: string, p?: Place) {
    request.current?.abort();
    results([]);
    highlight(-1);
    info("");
    show(!p);
    change(s, p);
  }
  function start() {
    request.current?.abort();
    const ctrl = new AbortController();
    request.current = ctrl;
    results([]);
    highlight(-1);
    show(false);
    return ctrl.signal;
  }
  async function search() {
    const signal = start();
    info("Buscando endereço…");
    try {
      const found = await lookup(value, signal);
      if (signal.aborted) return;
      results(found);
      show(!!found.length);
      info(
        found.length
          ? ""
          : "Nenhum endereço encontrado. Tente incluir a cidade.",
      );
    } catch {
      if (!signal.aborted)
        info(
          "Busca indisponível. Selecione uma cidade ou informe a distância manualmente.",
        );
    }
  }
  function locate() {
    if (!navigator.geolocation)
      return info("Localização indisponível. Escolha uma cidade.");
    const signal = start();
    info("Localizando…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (signal.aborted) return;
        const p: Place = {
          name: "Localização atual",
          pos: [+coords.latitude.toFixed(5), +coords.longitude.toFixed(5)],
        };
        update(p.name, p);
      },
      () => {
        if (!signal.aborted)
          info(
            "Não foi possível obter sua posição. Confira a permissão ou digite a origem.",
          );
      },
      { timeout: 12000, maximumAge: 60000 },
    );
  }
  return (
    <div
      className="cityBox"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          show(false);
          highlight(-1);
        }
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div className="cityInput">
        <input
          id={id}
          required
          maxLength={150}
          value={value}
          placeholder="Cidade ou endereço"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={id + "list"}
          aria-activedescendant={open && idx >= 0 ? id + idx : undefined}
          onChange={(e) => update(e.target.value)}
          onFocus={() => show(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && open) {
              e.preventDefault();
              show(false);
            }
            if (e.key === "Enter" && (open || !selected)) {
              e.preventDefault();
              if (open) {
                if (idx < 0 && list.length > 1) {
                  highlight(0);
                  return;
                }
                const p = list[idx] ?? list[0];
                update(p.name, p);
              } else if (value.trim().length >= 3) void search();
            }
            if (open && ["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              const next =
                e.key === "ArrowDown"
                  ? (idx + 1) % list.length
                  : idx <= 0
                    ? list.length - 1
                    : idx - 1;
              highlight(next);
              document
                .getElementById(id + next)
                ?.scrollIntoView({ block: "nearest" });
            }
          }}
        />
        {label === "Origem" && (
          <button
            type="button"
            title="Usar minha localização"
            aria-label="Usar minha localização"
            onClick={locate}
          >
            <LocateFixed />
          </button>
        )}
        <button
          type="button"
          disabled={value.trim().length < 3}
          onClick={search}
          title="Buscar endereço"
          aria-label={"Buscar endereço de " + label.toLowerCase()}
        >
          <Search />
        </button>
      </div>
      <div
        hidden={!open}
        role="listbox"
        id={id + "list"}
        aria-label={"Sugestões de " + label}
      >
        {open &&
          list.map((p, i) => (
            <button
              key={i}
              id={id + i}
              role="option"
              aria-selected={idx === i}
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => update(p.name, p)}
            >
              <MapPinned />
              {p.name}
            </button>
          ))}
      </div>
      {notice && <small role="status">{notice}</small>}
    </div>
  );
}
export type Mode = "auto" | "manual" | "later";
export function useTripRoute(original?: Journey, initial: Mode = "auto") {
  const [from, origin] = useState(original?.points[0]),
    [to, destination] = useState(original?.points[original.destination]);
  const [round, returning] = useState(
    !original || original.destination < original.points.length - 1,
  );
  const [route, result] = useState(original),
    [error, warn] = useState(""),
    [retry, attempt] = useState(0);
  const [mode, select] = useState<Mode>(initial);
  const [api, load] = useState<ApiMunicipios>();
  useEffect(() => {
    carregarMunicipios()
      .then(load)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (mode !== "auto" || !from || !to || route) return;
    const ctrl = new AbortController();
    async function calculate() {
      try {
        const plan = itinerary(from!, to!, round, original);
        const r = await drive(plan.points, plan.destination, ctrl.signal);
        if (!ctrl.signal.aborted) result(r);
      } catch (e) {
        if (!ctrl.signal.aborted)
          warn(
            e instanceof Error &&
              /^(Escolha|Ajuste|Sem trajeto)/.test(e.message)
              ? e.message
              : "Não foi possível calcular. Confira a conexão ou informe a distância manualmente.",
          );
      }
    }
    const timer = setTimeout(calculate, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [from, to, round, mode, original, route, retry]);
  function clear() {
    result(undefined);
    warn("");
  }
  return {
    from,
    to,
    route,
    round,
    error,
    mode,
    api,
    select,
    again: () => {
      warn("");
      attempt((n) => n + 1);
    },
    changeRound: (v: boolean) => {
      clear();
      returning(v);
    },
    pick: (start: boolean, p?: Place) => {
      clear();
      (start ? origin : destination)(p);
    },
  };
}
export function TripRoute({
  state,
  from,
  to,
  change,
}: {
  state: ReturnType<typeof useTripRoute>;
  from: string;
  to: string;
  change: (start: boolean, value: string) => void;
}) {
  const { route, round, error, api } = state;
  const summary = route && routeSummary(route);
  return (
    <div className="tripRoute">
      <City
        label="Origem"
        api={api}
        value={from}
        selected={state.from}
        change={(s, p) => {
          state.pick(true, p);
          change(true, s);
        }}
      />
      <City
        label="Destino"
        api={api}
        value={to}
        selected={state.to}
        change={(s, p) => {
          state.pick(false, p);
          change(false, s);
        }}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={round}
          onChange={(e) => state.changeRound(e.target.checked)}
        />
        Incluir volta à origem
      </label>
      <div aria-live="polite">
        {summary && route ? (
          <div className="routeEstimate">
            <div>
              <strong>
                {fmt(summary.out + summary.back)} km ·{" "}
                {minutes(summary.seconds)}
              </strong>
              <small>
                {round
                  ? "Ida " +
                    fmt(summary.out) +
                    " km + volta " +
                    fmt(summary.back) +
                    " km"
                  : "Somente ida"}{" "}
                · Sem trânsito em tempo real
              </small>
            </div>
            <TravelMap preview route={route} />
          </div>
        ) : error ? (
          <div role="alert">
            {error}
            <button className="green" type="button" onClick={state.again}>
              Tentar novamente
            </button>
          </div>
        ) : (
          <small>
            {state.from && state.to
              ? "Calculando rota…"
              : "Selecione as cidades na lista ou use a lupa para buscar um endereço."}
          </small>
        )}
      </div>
      <small>
        A lupa envia o texto ao Photon. Os pontos vão ao OSRM · FOSSGIS e ficam
        salvos com a viagem, inclusive a posição se usar o GPS.
      </small>
    </div>
  );
}
