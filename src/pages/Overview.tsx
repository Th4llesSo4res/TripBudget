import { coverFor } from "../services/cover";
import { fuelKm } from "../services/math";

import { TravelMap } from "../components/TravelMap";
import { useState } from "react";
import { PieChart, Pie, Tooltip, ResponsiveContainer } from "recharts";
import {
  Wallet,
  ChevronRight,
  Receipt,
  ChartNoAxesColumn,
  Coins,
  Fuel,
  CalendarDays,
  Users,
  Route,
  Pencil,
  Utensils,
  BedDouble,
  Mountain,
  Ticket,
  ShoppingBag,
  ParkingCircle,
  HeartPulse,
  CircleDollarSign,
} from "lucide-react";
import type { Trip, Expense } from "../types/model";
import { payments } from "../types/model";
import { sum, totals, calculate, distance } from "../services/math";
import { dt, br, fmt } from "../utils/format";
const colors = [
  "#50abff",
  "#ff7942",
  "#ffb460",
  "#f87588",
  "#ac91ff",
  "#f6d853",
  "#64dfe8",
  "#ed83cc",
  "#96a4b7",
];
export function ExpenseRow({
  t,
  e,
  edit,
}: {
  t: Trip;
  e: Expense;
  edit: () => void;
}) {
  const i = t.cats.indexOf(e.cat),
    Icon =
      [
        Fuel,
        BedDouble,
        Utensils,
        Ticket,
        Mountain,
        ParkingCircle,
        ShoppingBag,
        HeartPulse,
      ][i] || CircleDollarSign;
  return (
    <button className="entry" onClick={edit}>
      <i style={{ color: colors[i % 9] }}>
        <Icon />
      </i>
      <span>
        {e.title}
        <small>
          {e.cat} · {dt(e.date).slice(0, 5)} · {e.method}
        </small>
      </span>
      <b>{br(e.value)}</b>
    </button>
  );
}
export function Stats({ t }: { t: Trip }) {
  const { spent, planned, left, pct } = totals(t);
  return (
    <>
      <div className="stats">
        {[Wallet, ChartNoAxesColumn, Receipt, Coins].map((Icon, i) => (
          <section key={i}>
            <div className="flex items-center gap-2">
              <Icon
                style={{
                  color: [colors[0], colors[4], colors[2], colors[1]][i],
                }}
              />
              {
                [
                  "Orçamento",
                  "Total previsto",
                  "Total gasto",
                  "Saldo disponível",
                ][i]
              }
            </div>
            <strong className={i === 3 ? (left < 0 ? "warn" : "green") : ""}>
              {br([t.budget, planned, spent, left][i])}
            </strong>
          </section>
        ))}
      </div>
      <section className="usage">
        <div className="row">
          <b>Uso do orçamento</b>
          <b className={pct >= 85 ? "warn" : "green"}>
            {fmt(pct)}%{" "}
            {pct > 100 ? "· Excedido" : pct >= 85 ? "· Atenção" : ""}
          </b>
        </div>
        <div className="track">
          <div
            style={{
              width: Math.min(100, pct) + "%",
              background: pct >= 85 ? "#ff975d" : "var(--accent)",
            }}
          />
        </div>
      </section>
    </>
  );
}
export function Charts({ t, hide = false }: { t: Trip; hide?: boolean }) {
  const [active, set] = useState(-1);
  const list = t.cats
    .map((c, i) => ({
      name: hide && i >= 9 ? "Extra " + (i - 8) : c,
      value: sum(t.expenses.filter((e) => e.cat === c)),
      plan: sum(t.plans.filter((p) => p.cat === c)),
      fill: colors[i % 9],
    }))
    .filter((x) => x.value || x.plan)
    .sort((a, b) => b.value - a.value);
  const data = list.filter((x) => x.value),
    max = Math.max(1, ...list.flatMap((x) => [x.value, x.plan]));
  return (
    <div className="columns">
      <section>
        <h2>Gastos por categoria</h2>
        {data.length ? (
          <div className="donut">
            <div className="ring">
              <ResponsiveContainer width="100%" height={190}>
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="value"
                    innerRadius="72%"
                    outerRadius="96%"
                    paddingAngle={2}
                    cornerRadius={5}
                    stroke="none"
                    isAnimationActive={false}
                    onMouseEnter={(_, i) => set(i)}
                    onMouseLeave={() => set(-1)}
                  />
                  <Tooltip content={() => null} />
                </PieChart>
              </ResponsiveContainer>
              <div>
                <small>{data[active]?.name || "Total gasto"}</small>
                <b>{br(data[active]?.value ?? sum(t.expenses))}</b>
              </div>
            </div>
            <div>
              {data.map((x, i) => (
                <button
                  key={x.name}
                  className="legend"
                  onClick={() => set(active === i ? -1 : i)}
                >
                  <em style={{ background: x.fill }} />
                  {x.name}
                  <b>{fmt(Math.round((x.value * 100) / sum(t.expenses)))}%</b>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p>Registre uma despesa para ver a distribuição.</p>
        )}
      </section>
      <section>
        <h2>Planejado × realizado</h2>
        <small className="flex items-center gap-2 my-3">
          <em style={{ background: colors[4] }} />
          Planejado <em style={{ background: colors[1] }} />
          Realizado
        </small>
        {list.length ? (
          list.map((x) => (
            <details key={x.name} className="bars">
              <summary>
                <span>{x.name}</span>
                <div>
                  {[x.plan, x.value].map((v, j) => (
                    <div
                      key={j}
                      style={{
                        width: (v / max) * 100 + "%",
                        background: j ? colors[1] : colors[4],
                      }}
                    />
                  ))}
                </div>
                <b>{br(x.value)}</b>
              </summary>
              <small>
                Previsão {br(x.plan)} · Diferença {br(x.value - x.plan)}
              </small>
            </details>
          ))
        ) : (
          <p>Adicione previsões ou despesas para comparar.</p>
        )}
      </section>
    </div>
  );
}
export function Methods({ t }: { t: Trip }) {
  return (
    <section>
      <h2>Formas de pagamento</h2>
      {payments.map((m) => (
        <p key={m} className="row">
          {m}
          <b>{br(sum(t.expenses.filter((e) => e.method === m)))}</b>
        </p>
      ))}
    </section>
  );
}
export function Hero({
  t,
  edit,
  fuel,
  map,
}: {
  t: Trip;
  edit: () => void;
  fuel: () => void;
  map: () => void;
}) {
  const r = calculate(t);
  return (
    <div className={t.route ? "savedHero" : "normalHero"}>
      <article data-cover={coverFor(t.to)}>
        <button aria-label="Editar viagem" onClick={edit}>
          <Pencil />
        </button>
        <div className="eyebrow">{t.name}</div>
        <h1>{t.to}</h1>
        <div className="meta">
          <span>
            <CalendarDays />
            {dt(t.start)} – {dt(t.end)}
          </span>
          <span>
            <Users />
            {t.people} {t.people === 1 ? "viajante" : "viajantes"}
          </span>
        </div>
        <div className="meta">
          <span>
            <Route />
            {t.pendingMap ? "A definir" : fmt(fuelKm(t)) + " km"}
          </span>
          <button onClick={fuel}>
            <Fuel />
            {r ? br(r.cost) + " estimados" : "Calcular combustível"}
          </button>
        </div>
        <button className="openRoute" onClick={map}>
          <Route />
          {t.route ? "Ver mapa e rota" : "Planejar no mapa"}
        </button>
      </article>
      {t.route && (
        <div className="miniMap">
          <TravelMap route={t.route} preview />
          <button onClick={map} aria-label="Abrir mapa completo" />
        </div>
      )}
    </div>
  );
}
export function Report({ t }: { t: Trip }) {
  const [hide, toggle] = useState(false),
    { days, spent, left, planned } = totals(t),
    r = calculate(t);
  return (
    <>
      <div className="row controls">
        <label className="check">
          <input
            type="checkbox"
            checked={hide}
            onChange={() => toggle(!hide)}
          />
          Ocultar dados pessoais
        </label>
        <button className="primary" onClick={() => window.print()}>
          Imprimir / PDF
        </button>
      </div>
      <section>
        <h2>Aonde. · {hide ? "Resumo financeiro" : t.name}</h2>
        <p>
          {!hide &&
            t.from +
              " → " +
              t.to +
              " • " +
              dt(t.start) +
              " – " +
              dt(t.end) +
              " · "}
          {days} dias · {t.people} viajante(s)
        </p>
      </section>
      <Stats t={t} />
      <Charts t={t} hide={hide} />
      <div className="columns">
        <section>
          <h2>Resumo da viagem</h2>
          {[
            [left < 0 ? "Excedente" : "Sobra do orçamento", br(Math.abs(left))],
            ["Gasto menos previsão", br(spent - planned)],
            ["Média diária", br(spent / days)],
            ["Por viajante", br(spent / t.people)],
            ["Combustível estimado", r ? br(r.cost) : "Sem cálculo"],
            [
              "Combustível pago",
              br(sum(t.expenses.filter((e) => e.cat === t.cats[0]))),
            ],
          ].map(([a, b]) => (
            <p key={a} className="row">
              {a}
              <b>{b}</b>
            </p>
          ))}
        </section>
        <Methods t={t} />
      </div>
      <section>
        <h2>Detalhes por categoria</h2>
        {t.cats.map((c, i) => (
          <p className="row" key={i}>
            {hide && i >= 9 ? "Extra " + (i - 8) : c}
            <b>
              {br(sum(t.plans.filter((p) => p.cat === c)))} /{" "}
              {br(sum(t.expenses.filter((e) => e.cat === c)))}
            </b>
          </p>
        ))}
      </section>
    </>
  );
}

export function MobileOverview({
  t,
  trips,
  map,
}: {
  t: Trip;
  trips: () => void;
  map: () => void;
}) {
  const { left, pct, spent } = totals(t);
  const date = (value: string) =>
    new Date(value + "T12:00:00")
      .toLocaleDateString("pt-BR", { day: "numeric", month: "short" })
      .replace(" de ", " ")
      .replace(".", "");
  return (
    <>
      <button
        className="tripCover"
        data-cover={coverFor(t.to)}
        onClick={trips}
        aria-label={"Minhas viagens · " + t.name}
      >
        <span>{t.name}</span>
        <strong>{t.to}</strong>
        <small>
          {date(t.start)} a {date(t.end)} · {t.people}{" "}
          {t.people === 1 ? "viajante" : "viajantes"}
        </small>
      </button>
      <section className="balance">
        <span>Saldo disponível</span>
        <strong className={left < 0 ? "warn" : "green"}>{br(left)}</strong>
        <div className="row">
          <span>Orçamento</span>
          <b>{br(t.budget)}</b>
        </div>
        <div className="track">
          <div
            style={{
              width: Math.min(100, pct) + "%",
              background: pct >= 85 ? "#ff975d" : "var(--accent)",
            }}
          />
        </div>
        <div className="row">
          <b>{br(spent)} gastos</b>
          <span className={pct >= 85 ? "warn" : ""}>
            {fmt(Math.round(pct * 10) / 10)}%{" "}
            {pct > 100 ? "· Excedido" : "usado"}
          </span>
        </div>
      </section>
      <div className="tripTools">
        <button onClick={map}>
          <Route />
          {t.route ? "Ver trajeto" : "Planejar rota"}
        </button>
      </div>
    </>
  );
}
