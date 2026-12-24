import { TripRoute, useTripRoute, type Mode } from "./TripRoute";
import { applyRoute } from "../services/routes";
import { fuelKm } from "../services/math";
import { tourKm } from "../services/agenda";
import { useState, type ReactNode, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Trip, Fuel, Expense, Plan } from "../types/model";
import { payments } from "../types/model";
import { uid } from "../data/start";
import { br, fmt, today } from "../utils/format";
import { calculate, distance, compare } from "../services/math";
import cars from "../data/vehicles.json";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog aria-labelledby="formTitle" ref={ref} onCancel={close}>
      <div className="row">
        <h2 id="formTitle">{title}</h2>
        <button onClick={close} aria-label="Fechar">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function fields<T extends object>(v: T, set: (a: T) => void) {
  return (
    key: keyof T,
    label: string,
    type = "text",
    options: readonly string[] = [],
  ) => {
    const change = (x: unknown) => set({ ...v, [key]: x });
    const numeric = ["money", "num", "int", "optional", "price"].includes(type),
      money = ["money", "price"].includes(type),
      req = !["optional", "price", "note"].includes(type);
    return (
      <label>
        {label}
        {options.length ? (
          <select
            value={String(v[key])}
            onChange={(e) => change(e.target.value)}
          >
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : numeric ? (
          <input
            type="number"
            inputMode="decimal"
            required={req}
            min={req ? (type === "int" ? 1 : 0.01) : 0}
            step={type === "int" ? 1 : 0.01}
            max={money ? 1e9 : type === "int" ? 10000 : 1e6}
            placeholder={req ? "Informe" : "Opcional"}
            value={Number(v[key]) / (money ? 100 : 1) || ""}
            onChange={(e) =>
              change(
                money ? Math.round(+e.target.value * 100) : +e.target.value,
              )
            }
          />
        ) : (
          <input
            type={type === "date" ? "date" : "text"}
            maxLength={type === "note" ? 2000 : 150}
            required={req}
            value={String(v[key])}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </label>
    );
  };
}
export function Car({ f, set }: { f: Fuel; set: (x: Fuel) => void }) {
  const [year, setYear] = useState(""),
    [engine, setEngine] = useState(""),
    [version, setVersion] = useState("");
  const [q, search] = useState(""),
    [brand, b] = useState(""),
    [id, pick] = useState("");
  const filtered = cars.filter(
    (c) =>
      (!brand || brand === c.brand) &&
      [c.brand, c.model, c.year, c.version, c.engine]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const car = cars.find((c) => c.id === id);
  return (
    <details open={!f.car}>
      <summary>
        {f.car || "Selecionar veículo ou cadastrar manualmente"}
      </summary>
      <div className="grid2">
        <label>
          Fabricante
          <select
            value={brand}
            onChange={(e) => {
              b(e.target.value);
              search("");
              setYear("");
              setEngine("");
              setVersion("");
            }}
          >
            <option value="">Todos</option>
            {[...new Set(cars.map((c) => c.brand))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Pesquisar
          <input
            placeholder="Ex. Argo"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              setYear("");
              setEngine("");
              setVersion("");
            }}
          />
        </label>
      </div>
      <details>
        <summary>Filtrar ano, versão e motor</summary>
        {(
          [
            ["Ano-modelo", "year", year, setYear],
            ["Versão", "version", version, setVersion],
            ["Motorização", "engine", engine, setEngine],
          ] as const
        ).map(([name, k, x, fn]) => (
          <label key={k}>
            {name}
            <select value={x} onChange={(e) => fn(e.target.value)}>
              <option value="">Todos</option>
              {[...new Set(filtered.map((v) => v[k]).filter(Boolean))].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
        ))}
      </details>
      <label>
        Modelo, ano, versão e motor
        <select
          value={id}
          onChange={(e) => {
            const c = cars.find((c) => c.id === e.target.value);
            pick(e.target.value);
            set({
              ...f,
              car: c
                ? [c.brand, c.model, c.year, c.version, c.engine]
                    .filter(Boolean)
                    .join(" ")
                : "",
              tank: c?.tank ?? 0,
              ec: c?.ec ?? 0,
              er: c?.er ?? 0,
              gc: c?.gc ?? 0,
              gr: c?.gr ?? 0,
            });
          }}
        >
          <option value="">Cadastro manual</option>
          {filtered
            .filter(
              (c) =>
                (!year || String(c.year) === year) &&
                (!engine || engine === c.engine) &&
                (!version || version === c.version),
            )
            .map((c) => (
              <option value={c.id} key={c.id}>
                {[
                  c.brand,
                  c.model,
                  c.year || "ano a confirmar",
                  c.version,
                  c.engine,
                ]
                  .filter(Boolean)
                  .join(" ")}
              </option>
            ))}
        </select>
      </label>
      {car?.source ? (
        <p>
          <a href={car.source} target="_blank" rel="noreferrer">
            Inmetro • ciclo {car.source.includes("2023") ? "2023" : "2019"}
          </a>{" "}
          · Confira a versão e ajuste o consumo.
        </p>
      ) : (
        <p>Complete os dados desconhecidos conforme seu veículo.</p>
      )}
      {car?.tankSource && (
        <small>
          Tanque sugerido ·{" "}
          <a href={car.tankSource} target="_blank" rel="noreferrer">
            {fmt(car.tank!)} L
          </a>
          . Confira no manual do seu ano e versão.
        </small>
      )}
      {fields(f, set)("car", "Veículo, ano, versão e motor", "note")}
    </details>
  );
}
type Props = { t: Trip; save: (x: Trip) => void };
export function TripForm({ t, save, manual }: Props & { manual?: boolean }) {
  const state = useTripRoute(
    t.route,
    manual
      ? "manual"
      : t.pendingMap
        ? "later"
        : t.out && !t.route
          ? "manual"
          : "auto",
  );
  const [a, set] = useState(t),
    field = fields(a, set);
  const auto = state.mode === "auto",
    pending = state.mode === "later";
  const route = auto ? state.route : undefined;
  const ready = !!route || !auto;
  const draft = route
    ? applyRoute(a, route)
    : {
        ...a,
        route: undefined,
        pendingMap: pending,
        ...(pending
          ? { out: 0, back: 0, mode: "Ida e volta iguais" as const }
          : {}),
      };
  const fuelField = fields(a.fuel, (fuel) => set({ ...a, fuel }));
  const estimate = ready ? calculate(draft) : null;
  function change(start: boolean, value: string) {
    set((prev) => ({ ...prev, [start ? "from" : "to"]: value }));
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (a.end < a.start) return alert("Retorno anterior à saída.");
        if (a.agenda?.some((v) => v.day < a.start || v.until > a.end))
          return alert("Ajuste primeiro as datas dos lugares em Meu roteiro.");
        if (!ready) return;
        if (
          t.route &&
          t.route !== route &&
          !confirm(
            route
              ? "Substituir o traçado salvo pela nova rota?"
              : "Remover o traçado salvo e usar as novas informações?",
          )
        )
          return;
        save(draft);
      }}
    >
      {field("name", "Nome da viagem")}
      <label>
        Como definir a distância?
        <select
          value={state.mode}
          onChange={(e) => state.select(e.target.value as Mode)}
        >
          <option value="auto">Calcular automaticamente</option>
          <option value="manual">Informar quilômetros</option>
          <option value="later">Definir no mapa depois de salvar</option>
        </select>
      </label>
      {auto ? (
        <TripRoute state={state} from={a.from} to={a.to} change={change} />
      ) : (
        <div className="grid2">
          {(["from", "to"] as const).map((k) => (
            <label key={k}>
              {k === "from" ? "Origem" : "Destino"}
              <input
                required
                maxLength={150}
                value={a[k]}
                onChange={(e) => {
                  state.pick(k === "from");
                  change(k === "from", e.target.value);
                }}
              />
            </label>
          ))}
        </div>
      )}
      <div className="grid2">
        {field("start", "Saída", "date")}
        {field("end", "Retorno", "date")}
        {field("people", "Viajantes", "int")}
        {field("budget", "Orçamento (R$)", "money")}
      </div>
      {state.mode === "manual" && (
        <>
          {field("mode", "Distância", "", [
            "Ida e volta iguais",
            "Trechos diferentes",
            "Total manual",
          ])}
          <div className="grid2">
            {field(
              "out",
              a.mode === "Total manual" ? "Total (km)" : "Ida (km)",
              "num",
            )}
            {a.mode === "Trechos diferentes" &&
              field("back", "Volta (km)", "num")}
            {field("more", "Adicional (km)", "optional")}
          </div>
          <p>Total com adicional · {fmt(distance(a))} km</p>
        </>
      )}
      <Car f={a.fuel} set={(fuel) => set({ ...a, fuel })} />
      {auto && field("more", "Adicional (km)", "optional")}
      {a.fuel.car && (
        <>
          <div className="grid2">
            {fuelField("kind", "Combustível", "", ["Etanol", "Gasolina"])}
            {fuelField(
              a.fuel.kind === "Etanol" ? "e" : "g",
              "Preço (R$/L)",
              "price",
            )}
            {fuelField(
              a.fuel.kind === "Etanol" ? "er" : "gr",
              a.fuel.split ? "Estrada (km/L)" : "Média (km/L)",
              "optional",
            )}
            {fuelField("tank", "Tanque (L)", "optional")}
          </div>
          {estimate && (
            <div aria-live="polite" className="fuelPreview">
              <strong>{br(estimate.cost)} estimados</strong>
              <small>
                {fmt(estimate.liters)} L para {fmt(fuelKm(draft))} km no total
              </small>
            </div>
          )}
        </>
      )}
      {field("note", "Observações", "note")}
      <button disabled={!ready} className="primary">
        Salvar viagem
      </button>
    </form>
  );
}
export function FuelForm({ t, save }: Props) {
  const [f, set] = useState(t.fuel),
    field = fields(f, set),
    r = calculate(t, f),
    both = compare(t, f),
    km = fuelKm(t, f);
  return (
    <form
      className="columns"
      onSubmit={(e) => {
        e.preventDefault();
        if (r) save({ ...t, fuel: f });
      }}
    >
      <section>
        <Car f={f} set={set} />
        {tourKm(t) > 0 && (
          <p>
            Roteiro local · {fmt(tourKm(t))} km. Para evitar duplicidade,
            somamos ao trajeto principal o maior valor entre a margem e os
            percursos locais incluídos.
          </p>
        )}
        <div className="grid2">
          {field("kind", "Combustível", "", ["Etanol", "Gasolina"])}
          {field("tank", "Tanque (L)", "optional")}
          {field("extra", "Margem (km)", "optional")}
          <label>
            Distância total<strong>{fmt(km)} km</strong>
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={f.split}
            onChange={() => set({ ...f, split: !f.split })}
          />
          Separar cidade e estrada
        </label>
        {f.split && (
          <div className="grid2">
            {field("urban", "Cidade (km)", "optional")}
            <label>
              Estrada<strong>{fmt(km - f.urban)} km</strong>
            </label>
          </div>
        )}
        <div className="grid2">
          {field("e", "Etanol (R$/L)", "price")}
          {field("g", "Gasolina (R$/L)", "price")}
          {f.split && (
            <>
              {field("ec", "Etanol urbano (km/L)", "optional")}
              {field("gc", "Gasolina urbana (km/L)", "optional")}
            </>
          )}
          {field(
            "er",
            "Etanol · " + (f.split ? "estrada" : "média") + " (km/L)",
            "optional",
          )}
          {field(
            "gr",
            "Gasolina · " + (f.split ? "estrada" : "média") + " (km/L)",
            "optional",
          )}
        </div>
      </section>
      <section>
        <h2>Estimativa · {f.kind}</h2>
        {r ? (
          <>
            <h1 className="green">{br(r.cost)}</h1>
            {[
              ["Litros necessários", fmt(r.liters) + " L"],
              [
                "Autonomia",
                r.range ? fmt(r.range) + " km" : "Informe o tanque",
              ],
              ["Custo por km", br(r.rate)],
              ...(t.mode === "Total manual"
                ? []
                : [
                    ["Ida", br(r.out)],
                    ["Volta", br(r.back)],
                  ]),
            ].map(([a, b]) => (
              <p className="row" key={a}>
                {a}
                <b>{b}</b>
              </p>
            ))}
            <p>
              Trechos usam o custo médio por km. Adicionais entram apenas no
              total.
            </p>
            {both ? (
              <div className="hint">
                Etanol {br(both.e)} · Gasolina {br(both.g)}
                <br />
                <b>
                  {both.best} · economia de {br(both.saving)}
                </b>
              </div>
            ) : (
              <p>Preencha os dois combustíveis para comparar.</p>
            )}
          </>
        ) : (
          <p>
            Informe preço e consumo positivos para o combustível selecionado. A
            distância urbana deve caber no percurso.
          </p>
        )}
        <p>Estimativas variam com trânsito, estrada, condução e carga.</p>
        <button disabled={!r} className="primary">
          Salvar cálculo
        </button>
      </section>
    </form>
  );
}
export function ItemForm({
  t,
  save,
  item,
  planned,
  link,
}: { item?: Plan | Expense; planned: boolean; link?: Plan } & Props) {
  const [a, set] = useState({
    id: uid(),
    cat: t.cats[0],
    title: "",
    note: "",
    value: 0,
    people: 1,
    method: payments[0] as Expense["method"],
    date: today(),
    plan: "",
    ...item,
    ...(link
      ? { title: link.title, cat: link.cat, value: link.value, plan: link.id }
      : {}),
  });
  const field = fields(a, set),
    [paid, pay] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const { id, title, cat, note, value, people, method, date, plan } = a;
        const base = { id, title, cat, note, value };
        const expenses = t.expenses
          .filter((x) => planned || x.id !== id)
          .map((x) => (planned && x.plan === id ? { ...x, cat } : x));
        if (!planned || paid)
          expenses.unshift({
            ...base,
            id: planned ? uid() : id,
            method,
            date,
            plan: planned ? id : plan,
          });
        save({
          ...t,
          expenses,
          plans: planned
            ? [{ ...base, people }, ...t.plans.filter((p) => p.id !== id)]
            : t.plans,
        });
      }}
    >
      {!planned && (
        <label>
          Vincular ao planejamento
          <select
            value={a.plan}
            onChange={(e) => {
              const p = t.plans.find((x) => x.id === e.target.value);
              set(
                p
                  ? {
                      ...a,
                      title: p.title,
                      cat: p.cat,
                      plan: p.id,
                      value: p.value,
                    }
                  : { ...a, plan: "" },
              );
            }}
          >
            <option value="">Sem vínculo</option>
            {t.plans
              .filter(
                (p) =>
                  !t.expenses.some((x) => x.plan === p.id && x.id !== a.id),
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} · {br(p.value)}
                </option>
              ))}
          </select>
        </label>
      )}
      {field("title", "Descrição")}
      <div className="grid2">
        {field("value", "Valor total (R$)", "money")}
        {planned || !a.plan ? (
          field("cat", "Categoria", "", t.cats)
        ) : (
          <label>
            Categoria<strong>{a.cat}</strong>
          </label>
        )}
      </div>
      {planned && (
        <>
          {field("people", "Pessoas incluídas", "int")}
          <p>{br(a.value / a.people || 0)} por pessoa</p>
          {!t.expenses.some((x) => x.plan === a.id) && (
            <label className="check">
              <input
                type="checkbox"
                checked={paid}
                onChange={() => pay(!paid)}
              />
              Já paguei este valor
            </label>
          )}
        </>
      )}
      {(!planned || paid) && (
        <div className="grid2">
          {field("date", "Data", "date")}
          {field("method", "Pagamento", "", payments)}
        </div>
      )}
      {field("note", "Observação (opcional)", "note")}
      <button className="primary">
        {planned ? "Salvar previsão" : "Salvar despesa"}
      </button>
    </form>
  );
}
