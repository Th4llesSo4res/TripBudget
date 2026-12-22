import { useState, useEffect, useRef, useMemo } from "react";
import {
  BedDouble,
  Mountain,
  Utensils,
  MapPin,
  ArrowUp,
  ArrowDown,
  Plus,
  ChevronRight,
  ChevronLeft,
  Route,
  ExternalLink,
} from "lucide-react";
import {
  type Visit,
  type Day,
  visits,
  lodging,
  stops,
  points,
  shift,
  kmOf,
  validDay,
} from "../services/agenda";
import { minutes, navigation } from "../services/routes";
import { drive } from "../repositories/mapApi";
import type { Trip, Plan } from "../types/model";
import { br, fmt, today, dt } from "../utils/format";
import { TravelMap } from "../components/TravelMap";
import { VisitEditor } from "./VisitEditor";
import "./agenda.css";

const icons = {
  Hospedagem: BedDouble,
  Atrativo: Mountain,
  Restaurante: Utensils,
  Outro: MapPin,
};
const addDay = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
const dayName = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
type Props = { t: Trip; commit: (t: Trip) => boolean; pay: (p: Plan) => void };
function AgendaRoute({
  t,
  day,
  commit,
}: {
  t: Trip;
  day: string;
  commit: Props["commit"];
}) {
  const latest = useRef(t);
  latest.current = t;
  const saved = t.days?.find((d) => d.day === day && validDay(t, d));
  const stay = lodging(t, day);
  const [loop, setLoop] = useState(saved?.loop ?? !!stay?.pos),
    [busy, setBusy] = useState(false),
    [error, warn] = useState("");
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => () => ctrl.current?.abort(), []);
  const list = stops(t, day, loop),
    pts = points(t, day, loop);
  const pins = useMemo(() => {
    const order = stops(t, day, loop);
    const markers = order.flatMap((v, i) =>
      v.pos && !(loop && i === order.length - 1)
        ? [{ pos: v.pos, name: v.name, label: String.fromCharCode(65 + i) }]
        : [],
    );
    if (stay?.pos && !order.length)
      markers.push({ pos: stay.pos, name: stay.name, label: "H" });
    return markers;
  }, [t, day, loop, stay]);
  const missing = list.filter((v) => !v.pos).map((v) => v.name);
  const route = saved?.loop === loop ? saved.route : undefined;
  function store(item: Day) {
    const base = latest.current;
    return commit({
      ...base,
      days: [...(base.days ?? []).filter((d) => d.day !== day), item],
    });
  }
  async function run() {
    const c = new AbortController();
    ctrl.current = c;
    setBusy(true);
    warn("");
    try {
      const path = await drive(
        pts,
        loop ? pts.length - 2 : pts.length - 1,
        c.signal,
      );
      if (!c.signal.aborted) store({ day, loop, route: path, include: false });
    } catch {
      if (!c.signal.aborted)
        warn(
          "Não foi possível calcular. Confira a internet e marque pontos distintos perto das vias de acesso.",
        );
    } finally {
      if (!c.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="agendaRoute">
      <h2>Trajeto do dia</h2>
      {stay && (
        <label className="check">
          <input
            type="checkbox"
            disabled={busy}
            checked={loop}
            onChange={() => {
              setLoop(!loop);
              warn("");
            }}
          />
          Sair da hospedagem e voltar para ela
        </label>
      )}
      {list.length > 0 && (
        <p className="pathNames">
          {list
            .map(
              (v, i) =>
                String.fromCharCode(
                  65 + (loop && i === list.length - 1 ? 0 : i),
                ) +
                " · " +
                v.name,
            )
            .join(" → ")}
        </p>
      )}
      {route && saved ? (
        <>
          <TravelMap route={route} />
          <div className="row">
            <b>
              {fmt(kmOf(route))} km ·{" "}
              {minutes(route.legs.reduce((n, l) => n + l.seconds, 0))}
            </b>
            {route.points.length <= 5 && (
              <a
                href={navigation(route, 1).google}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps ↗
              </a>
            )}
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={saved.include}
              onChange={() => store({ ...saved, include: !saved.include })}
            />
            Incluir no cálculo de combustível
          </label>
          <small>
            Inclua apenas deslocamentos fora da rota principal. A margem de{" "}
            {fmt(t.fuel.extra)} km cobre os primeiros quilômetros dos dias
            incluídos. O excedente entra na estimativa.
          </small>
          <button
            className="green"
            onClick={() =>
              commit({ ...t, days: t.days?.filter((d) => d.day !== day) })
            }
          >
            Remover trajeto do dia
          </button>
        </>
      ) : (
        <>
          {pins.length > 0 && <TravelMap pins={pins} />}
          {saved && (
            <p>
              O percurso salvo ainda está em uso. Volte à opção anterior para
              vê-lo ou calcule outro para substituí-lo.
            </p>
          )}
          {missing.length ? (
            <p>
              Marque a localização em Editar ·{" "}
              {[...new Set(missing)].join(", ")}.
            </p>
          ) : pts.length < 2 ? (
            <p>
              Adicione dois lugares com localização ou um passeio com saída e
              retorno à hospedagem.
            </p>
          ) : pts.length > 26 ? (
            <p>
              O mapa aceita até 26 pontos por dia, incluindo saída e retorno.
            </p>
          ) : (
            <>
              <button className="primary" disabled={busy} onClick={run}>
                <Route />
                {busy ? "Calculando…" : "Calcular e salvar trajeto"}
              </button>
              <small>
                O cálculo envia os pontos ao OSRM. A rota principal continua
                como está.
              </small>
            </>
          )}
          {error && (
            <p role="alert" className="warn">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
export function Agenda({ t, commit, pay }: Props) {
  const now = today();
  const [day, select] = useState(
    now >= t.start && now <= t.end ? now : t.start,
  );
  const [draft, edit] = useState<Visit>();
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const active = el?.querySelector(
      "button[aria-pressed=true]",
    ) as HTMLElement | null;
    if (el && active)
      el.scrollLeft =
        active.offsetLeft - el.clientWidth / 2 + active.offsetWidth / 2;
  }, [day]);
  const list = visits(t, day),
    stay = lodging(t, day),
    days = (Date.parse(t.end) - Date.parse(t.start)) / 86400000 + 1;
  const hotels = (t.agenda ?? []).filter(
    (v) => v.kind === "Hospedagem" && day >= v.day && day <= v.until,
  );
  function create(hotel = false) {
    edit({
      id: crypto.randomUUID(),
      kind: hotel ? "Hospedagem" : "Atrativo",
      name: "",
      day,
      time: "",
      until: hotel ? t.end : day,
      endTime: "",
      status: "Planejado",
      price: 0,
      plan: "",
      photo: "",
      url: "",
      address: "",
      note: "",
    });
  }
  function card(v: Visit, i: number) {
    const Icon = icons[v.kind],
      hotel = v.kind === "Hospedagem";
    const plan = t.plans.find((p) => p.id === v.plan);
    const paid = plan && t.expenses.find((e) => e.plan === plan.id);
    const destination = v.pos?.join(",") || v.address || v.name + ", " + t.to;
    return (
      <div className="visit" key={v.id}>
        <div className="visitHead">
          <button
            className="visitMain"
            onClick={() => edit(v)}
            aria-label={"Editar " + v.name}
          >
            {v.photo ? (
              <img className="visitImage" src={v.photo} alt="" />
            ) : (
              <span className={"visitImage " + v.kind}>
                <Icon />
              </span>
            )}
            <span>
              <small>
                {hotel
                  ? "Hospedagem"
                  : (v.time || "Sem horário") + " · " + v.kind}
              </small>
              <b>{v.name}</b>
              {hotel ? (
                <small>
                  Entrada {dt(v.day).slice(0, 5)} {v.time} · Saída{" "}
                  {dt(v.until).slice(0, 5)} {v.endTime}
                </small>
              ) : null}
              <small className={v.status === "Cancelado" ? "warn" : "green"}>
                {v.status}
                {v.price > 0 ? " · " + br(v.price) : ""}
                {paid ? " · Pago" : plan ? " · Previsto" : ""}
              </small>
            </span>
          </button>
          {!hotel && list.length > 1 && (
            <div className="order">
              <button
                aria-label={"Subir " + v.name}
                disabled={!i}
                onClick={() => commit(shift(t, v, -1))}
              >
                <ArrowUp />
              </button>
              <button
                aria-label={"Descer " + v.name}
                disabled={i === list.length - 1}
                onClick={() => commit(shift(t, v, 1))}
              >
                <ArrowDown />
              </button>
            </div>
          )}
        </div>
        {v.address && <small>{v.address}</small>}
        {v.note && <p className="memo">{v.note}</p>}
        <div className="visitActions">
          <button onClick={() => edit(v)}>Editar</button>
          {v.url && (
            <a target="_blank" rel="noreferrer" href={v.url}>
              {hotel ? "Ver anúncio" : "Site"} <ExternalLink />
            </a>
          )}
          <a
            href={
              "https://www.google.com/maps/dir/?api=1&destination=" +
              encodeURIComponent(destination)
            }
            target="_blank"
            rel="noreferrer"
          >
            Google Maps
          </a>
          <a
            href={
              "https://www.waze.com/ul?" +
              (v.pos ? "ll=" : "q=") +
              encodeURIComponent(destination) +
              "&navigate=yes"
            }
            target="_blank"
            rel="noreferrer"
          >
            Waze
          </a>
          {plan && !paid && (
            <button onClick={() => pay(plan)}>Registrar pagamento</button>
          )}
        </div>
      </div>
    );
  }
  const active = list.filter((v) => v.status !== "Cancelado");
  return (
    <div className="agenda">
      {days <= 60 ? (
        <div className="dayStrip" ref={strip}>
          {Array.from({ length: days }, (_, i) => {
            const d = addDay(t.start, i);
            return (
              <button
                key={d}
                aria-pressed={d === day}
                onClick={() => select(d)}
              >
                <small>Dia {i + 1}</small>
                {dayName(d)}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="row">
          <button
            disabled={day === t.start}
            aria-label="Dia anterior"
            onClick={() => select(addDay(day, -1))}
          >
            <ChevronLeft />
          </button>
          <input
            style={{ width: "auto" }}
            type="date"
            aria-label="Dia"
            value={day}
            min={t.start}
            max={t.end}
            onChange={(e) => {
              const d = e.target.value;
              if (d >= t.start && d <= t.end) select(d);
            }}
          />
          <button
            disabled={day === t.end}
            aria-label="Próximo dia"
            onClick={() => select(addDay(day, 1))}
          >
            <ChevronRight />
          </button>
        </div>
      )}
      <div className="dayGrid">
        <div className="stages">
          {hotels.map((v) => card(v, -1))}
          {!stay && (
            <button className="stayAdd" onClick={() => create(true)}>
              <BedDouble />
              Adicionar hospedagem
              <ChevronRight />
            </button>
          )}
          <div className="row">
            <h2>Paradas do dia</h2>
            <button className="primary" onClick={() => create()}>
              <Plus />
              Lugar
            </button>
          </div>
          {list.length ? (
            list.map(card)
          ) : (
            <section className="emptyDay">
              <Mountain />
              <h2>O que vamos visitar?</h2>
              <p>
                Adicione um atrativo ou restaurante. Use as setas para escolher
                a ordem das visitas.
              </p>
            </section>
          )}
          {active.length > 0 && (
            <div className="row">
              <small>Valor dos passeios e paradas</small>
              <b>{br(active.reduce((n, v) => n + v.price, 0))}</b>
            </div>
          )}
        </div>
        <AgendaRoute
          key={JSON.stringify([
            day,
            t.agenda?.map((v) => [
              v.id,
              v.name,
              v.day,
              v.until,
              v.pos,
              v.status,
            ]),
            t.days?.find((d) => d.day === day)?.loop,
          ])}
          day={day}
          t={t}
          commit={commit}
        />
      </div>
      {draft && (
        <VisitEditor
          t={t}
          initial={draft}
          close={() => edit(undefined)}
          commit={(next) => {
            const ok = commit(next);
            if (ok)
              select(next.agenda?.find((x) => x.id === draft.id)?.day ?? day);
            return ok;
          }}
        />
      )}
    </div>
  );
}
