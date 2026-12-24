import { coverFor } from "./services/cover";
import { Tour } from "./components/Tour";
import { useTour } from "./hooks/useTour";
import { destination } from "./services/tour";
import { BookOpen } from "lucide-react";
import { Entry } from "./components/Entry";
import { Offline } from "./components/Offline";
import { Avatar } from "./components/Profile";
import { Preview } from "./pages/Preview";
import { Agenda } from "./pages/Agenda";
import { clean } from "./services/agenda";
import { CalendarDays } from "lucide-react";
import { Routes } from "./pages/Routes";
import { Map as RouteIcon } from "lucide-react";
import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import "@fontsource-variable/manrope";
import "./style.css";
import {
  LayoutDashboard,
  Home,
  Menu,
  Settings,
  ChevronRight,
  MapPinned,
  Fuel,
  ListChecks,
  ReceiptText,
  ChartPie,
  Sun,
  Moon,
  Plus,
  HardDrive,
  DatabaseBackup,
  Trash2,
  Pencil,
  ChevronDown,
} from "lucide-react";
import { useTrips } from "./hooks/useTrips";
import { Modal, TripForm, ItemForm, FuelForm } from "./components/Forms";
import {
  ExpenseRow,
  Stats,
  MobileOverview,
  Methods,
  Hero,
  Report,
} from "./pages/Overview";
import { empty, fresh } from "./data/start";
import { totals, sum, calculate } from "./services/math";
import { dt, br, today, csv, download } from "./utils/format";
import {
  schema,
  type Trip,
  type Expense,
  type Plan,
  payments,
} from "./types/model";
const pages = [
  "Visão geral",
  "Viagens",
  "Combustível",
  "Planejamento",
  "Despesas",
  "Relatório",
  "Backup",
  "Mapa e Rotas",
  "Mais",
  "Configurações",
  "Meu roteiro",
];
type Box =
  | { type: "trip"; trip?: Trip; manual?: boolean }
  | { type: "expense" | "plan"; item?: Expense | Plan; link?: Plan }
  | { type: "cat" };
function App({ exitDemo }: { exitDemo?: () => void }) {
  const {
    account,
    personal,
    db,
    status,
    ready,
    demo,
    save,
    preview,
    leave,
    sync,
    useRemote,
  } = useTrips(exitDemo);
  const [exported, setExported] = useState("");
  const [page, go] = useState(0),
    [box, open] = useState<Box | null>(null),
    [light, theme] = useState(localStorage.theme === "light"),
    [q, search] = useState(""),
    [cat, filter] = useState(""),
    [date, day] = useState(""),
    [pay, method] = useState(""),
    [toast, say] = useState("");
  const [mobile, setMobile] = useState(
    () => matchMedia("(max-width: 920px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width: 920px)");
    const sync = () => setMobile(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  const t = db.trips.find((v) => v.id === db.active)!;
  function reset() {
    search("");
    filter("");
    day("");
    method("");
  }
  function done() {
    open(null);
    say(demo ? "Alteração na demonstração" : "Dados salvos neste dispositivo");
    setTimeout(() => say(""), 2200);
  }
  function update(a: Trip) {
    a = clean(a);
    if (save({ ...db, trips: db.trips.map((v) => (v.id === a.id ? a : v)) })) {
      done();
      reset();
      return true;
    }
    return false;
  }
  function choose(id: string) {
    if (id !== db.active) save({ ...db, active: id });
    reset();
    go(0);
  }
  function removeItem() {
    if (
      !box ||
      !("item" in box) ||
      !box.item ||
      !confirm("Excluir este registro? Pagamentos já feitos serão preservados.")
    )
      return;
    const id = box.item.id;
    update({
      ...t,
      plans: t.plans.filter((x) => x.id !== id),
      expenses: t.expenses
        .filter((x) => x.id !== id)
        .map((x) => (x.plan === id ? { ...x, plan: "" } : x)),
    });
  }
  const add = exitDemo ?? (() => open({ type: "trip" }));
  const icon = (
    <button
      aria-label="Alternar tema"
      onClick={() => {
        localStorage.theme = light ? "dark" : "light";
        theme(!light);
      }}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  );
  const [busy, setBusy] = useState(false);
  const [dismissed, dismiss] = useState(false);
  useEffect(() => {
    const resume = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, []);
  const tour = useTour(account, ready && !demo && !box);
  const showMore = tour.index !== null && destination(tour.index, mobile).more;
  if (!ready)
    return (
      <main>
        {status}
        {!status.startsWith("Carregando") && (
          <button onClick={() => location.reload()}>Recarregar</button>
        )}
      </main>
    );
  const hasTrips =
    account && (demo ? personal().trips.length > 0 : db.trips.length > 0);
  const accountButton = account && (
    <button
      className="green"
      disabled={busy || !status.startsWith("Supabase")}
      onClick={async () => {
        if (
          account.anonymous &&
          hasTrips &&
          !confirm(
            "Vincular as viagens desta sessão ao Google? Use sua conta pessoal. Se o e-mail já estiver vinculado, as contas não serão mescladas.",
          )
        )
          return;
        if (
          !account.anonymous &&
          !confirm(
            "Sair da conta neste dispositivo? Entre de novo com a mesma conta para recuperar suas viagens.",
          )
        )
          return;
        setBusy(true);
        try {
          await account.changeAccount(Boolean(hasTrips));
        } catch (err) {
          alert(
            err instanceof Error ? err.message : "Falha ao acessar a conta.",
          );
          setBusy(false);
        }
      }}
    >
      {busy
        ? "Aguarde…"
        : account.anonymous
          ? hasTrips
            ? "Vincular Google"
            : "Entrar com Google"
          : "Sair da conta"}
    </button>
  );
  const accountPanel = account && (
    <section>
      <h2>Conta</h2>
      {account.profile ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            margin: "16px 0 8px",
          }}
        >
          <Avatar profile={account.profile} large />
          <div style={{ minWidth: 0 }}>
            <strong>{account.profile.name}</strong>
            <small
              style={{
                display: "block",
                color: "var(--dim)",
                overflowWrap: "anywhere",
              }}
            >
              {account.email}
            </small>
          </div>
        </div>
      ) : (
        <p>
          {hasTrips
            ? "Vincule esta sessão antes de entrar em outro aparelho."
            : "Acesse suas viagens com a conta Google vinculada."}
        </p>
      )}
      {accountButton}
      {!account.anonymous && (
        <small>
          Atualize a página para carregar alterações feitas em outro
          dispositivo.
        </small>
      )}
    </section>
  );
  const rows = t
    ? [...t.expenses]
        .sort((a, b) => b.date.localeCompare(a.date))
        .filter(
          (e) =>
            page !== 4 ||
            ((!cat || cat === e.cat) &&
              (!pay || pay === e.method) &&
              (!date || date === e.date) &&
              (e.title + " " + e.note).toLowerCase().includes(q.toLowerCase())),
        )
    : [];
  function navigate(id: number) {
    reset();
    go(id);
    window.scrollTo(0, 0);
  }
  const more = [
    { id: 10, label: "Meu roteiro", Icon: CalendarDays },
    { id: 1, label: "Minhas viagens", Icon: MapPinned },
    { id: 3, label: "Planejamento", Icon: ListChecks },
    { id: 2, label: "Combustível", Icon: Fuel },
    { id: 5, label: "Relatórios", Icon: ChartPie },
    { id: 6, label: "Backup", Icon: DatabaseBackup },
    { id: 9, label: "Configurações", Icon: Settings },
  ];
  const expenses = (
    <section className={mobile && page === 0 ? "latest" : ""}>
      <div className="row">
        <h2>{page === 0 ? "Últimas despesas" : "Lançamentos"}</h2>
        {page === 0 ? (
          <button
            className="green"
            onClick={() => {
              reset();
              go(4);
            }}
          >
            Ver todas
          </button>
        ) : (
          <b>{br(sum(rows))}</b>
        )}
      </div>
      {rows.length ? (
        rows
          .slice(0, page === 0 ? 3 : undefined)
          .map((e) => (
            <ExpenseRow
              key={e.id}
              e={e}
              t={t}
              edit={() => open({ type: "expense", item: e })}
            />
          ))
      ) : !t.expenses.length ? (
        <div className="emptyExpenses">
          <ReceiptText />
          <b>Nenhum gasto registrado</b>
          <button className="green" onClick={() => open({ type: "expense" })}>
            <Plus /> Registrar primeiro gasto
          </button>
        </div>
      ) : (
        <p>Nenhum gasto encontrado com esses filtros.</p>
      )}
    </section>
  );
  return (
    <div className={light ? "app light" : "app"}>
      <aside>
        <div className="logo">
          <img src="/favicon.svg" alt="" width="34" height="34" />
          Aonde<span>.</span>
        </div>
        <nav aria-label="Navegação principal">
          {mobile
            ? [
                { id: 0, label: "Início", Icon: Home },
                { id: 7, label: "Mapa", Icon: RouteIcon },
                {
                  id: -1,
                  label: t ? "Nova despesa" : "Nova viagem",
                  Icon: Plus,
                },
                { id: 4, label: "Gastos", Icon: ReceiptText },
                { id: 8, label: "Mais", Icon: Menu },
              ].map(({ id, label, Icon }) => {
                const active =
                  page === id || (id === 8 && more.some((m) => m.id === page));
                return (
                  <button
                    key={id}
                    data-tour={id}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className={
                      id === -1 ? "quickAdd" : active ? "selected" : ""
                    }
                    onClick={() =>
                      id === -1
                        ? t
                          ? open({ type: "expense" })
                          : add()
                        : navigate(id)
                    }
                  >
                    <Icon />
                    {id !== -1 && <small>{label}</small>}
                  </button>
                );
              })
            : [0, 1, 10, 7, 2, 3, 4, 5, 6].map((i) => {
                const Icon = [
                  LayoutDashboard,
                  MapPinned,
                  Fuel,
                  ListChecks,
                  ReceiptText,
                  ChartPie,
                  DatabaseBackup,
                  RouteIcon,
                  Settings,
                  Menu,
                  CalendarDays,
                ][i];
                return (
                  <button
                    key={i}
                    data-tour={i}
                    className={page === i ? "selected" : ""}
                    onClick={() => navigate(i)}
                  >
                    <Icon />
                    {pages[i]}
                  </button>
                );
              })}
        </nav>
        {account && !mobile && (
          <button
            style={{ marginTop: "auto", justifyContent: "flex-start" }}
            aria-label="Minha conta"
            onClick={() => navigate(9)}
          >
            {account.profile ? (
              <>
                <Avatar profile={account.profile} />
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {account.profile.first}
                </span>
              </>
            ) : (
              <>
                <Settings />
                Minha conta
              </>
            )}
          </button>
        )}
        <footer style={{ marginTop: account ? 0 : "auto" }}>
          <HardDrive />
          {status}
        </footer>
      </aside>
      <main>
        <div className="mobile row">
          <div className="logo">
            <img src="/favicon.svg" alt="" width="34" height="34" />
            Aonde<span>.</span>
          </div>
          {demo ? (
            <button
              className="demoChip"
              onClick={exitDemo ?? (() => navigate(8))}
            >
              {exitDemo ? "Sair da demo" : "Demonstração"}
            </button>
          ) : t && page !== 0 ? (
            <button className="tripLink" onClick={() => navigate(1)}>
              {t.name}
              <ChevronDown />
            </button>
          ) : null}
        </div>
        {(!mobile || page !== 0 || showMore) && (
          <header>
            <h2>{pages[showMore ? 8 : page]}</h2>
            {!showMore && (!mobile || page === 1 || page === 3) && (
              <div className="actions">
                {t && !mobile && (
                  <div className="switch">
                    <MapPinned />
                    <select
                      aria-label="Viagem ativa"
                      value={t.id}
                      onChange={(e) =>
                        e.target.value === "new"
                          ? add()
                          : choose(e.target.value)
                      }
                    >
                      {db.trips.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                      <option value="new">+ Nova viagem</option>
                    </select>
                    <ChevronDown />
                  </div>
                )}
                <div className="desktop">{icon}</div>
                <button
                  className="primary"
                  onClick={() =>
                    !t || page === 1
                      ? add()
                      : open({ type: page === 3 ? "plan" : "expense" })
                  }
                >
                  <Plus />
                  {!t || page === 1
                    ? "Nova viagem"
                    : page === 3
                      ? "Nova previsão"
                      : "Nova despesa"}
                </button>
              </div>
            )}
          </header>
        )}
        {account?.notice && !dismissed && (
          <div className="row demo" role="status">
            <span>{account.notice}</span>
            <button onClick={() => dismiss(true)}>Fechar</button>
          </div>
        )}
        {account?.anonymous && !hasTrips && page === 0 && accountButton}
        {demo && (!mobile || page === 8 || !t) && (
          <div className="demo row">
            <span>Demonstração · dados fictícios e temporários</span>
            <button
              onClick={() => {
                leave();
                go(1);
                reset();
              }}
            >
              Sair da demo
            </button>
            {!exitDemo && <button onClick={add}>Criar viagem</button>}
          </div>
        )}
        {status.includes("•") && !status.startsWith("Supabase") && (
          <div role="status" className="warn">
            {status}
            {status.includes("envio pendente") && (
              <button className="green" onClick={() => void sync()}>
                Tentar sincronizar
              </button>
            )}
            {status.startsWith("Conflito") && (
              <button
                className="green"
                onClick={() => {
                  if (demo) leave();
                  navigate(6);
                }}
              >
                Abrir backup
              </button>
            )}
          </div>
        )}
        {page === 8 || showMore ? (
          <section className="moreList">
            {more.map(({ id, label, Icon }) => (
              <button
                key={id}
                data-tour={mobile ? id : undefined}
                onClick={() => navigate(id)}
              >
                {id === 9 && account?.profile ? (
                  <Avatar profile={account.profile} />
                ) : (
                  <Icon />
                )}
                {label}
                <ChevronRight />
              </button>
            ))}
          </section>
        ) : page === 9 ? (
          <>
            {accountPanel}
            <section>
              <h2>Como usar o Aonde.</h2>
              <button className="green" onClick={() => tour.move(0)}>
                <BookOpen />
                Rever tutorial
              </button>
            </section>
            <Offline />
            <section>
              <div className="row">
                <h2>Tema {light ? "claro" : "escuro"}</h2>
                {icon}
              </div>
              <p>{status}</p>
              <button className="green" onClick={() => navigate(6)}>
                Backup e restauração
              </button>
            </section>
          </>
        ) : page === 6 ? (
          <section>
            <h2>{status}</h2>
            <p>
              {account && !account.anonymous
                ? "Use a mesma conta nos seus dispositivos e recarregue antes de editar. Evite editar em dois aparelhos ao mesmo tempo."
                : "Faça um backup antes de limpar o navegador ou mudar de aparelho. A sessão anônima depende deste navegador."}
            </p>
            <div className="actions">
              <button
                className="primary"
                onClick={() => {
                  const snapshot = JSON.stringify(db);
                  download(demo ? "demo.json" : "aonde.json", snapshot);
                  if (!demo && status.startsWith("Conflito"))
                    setExported(snapshot);
                }}
              >
                Exportar JSON
              </button>
              {t && (
                <button onClick={() => download("despesas.csv", csv(t))}>
                  Despesas CSV
                </button>
              )}
            </div>
            {!demo && status.startsWith("Conflito") && (
              <>
                <p>
                  Confira o arquivo exportado antes de carregar a nuvem. Depois,
                  registre apenas os gastos que ficaram de fora.
                </p>
                <button
                  className="green"
                  disabled={exported !== JSON.stringify(db)}
                  onClick={async () => {
                    if (!(await useRemote(exported)))
                      alert(
                        "Confira a conexão e exporte a versão atual antes de tentar novamente.",
                      );
                  }}
                >
                  Usar versão da nuvem
                </button>
              </>
            )}
            <p>
              O JSON inclui todas as viagens do modo atual. A restauração
              substitui os dados pessoais deste aplicativo, mesmo a partir da
              demonstração.
            </p>
            <label>
              Restaurar backup JSON
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    const d = schema.parse(JSON.parse(await f.text()));
                    if (
                      confirm(
                        "Substituir todas as suas viagens por " +
                          d.trips.length +
                          " viagem(ns) do arquivo?",
                      ) &&
                      save(d, true)
                    ) {
                      reset();
                      go(0);
                    }
                  } catch {
                    alert("Arquivo inválido. Nada foi substituído.");
                  }
                }}
              />
            </label>
            {!demo && (
              <button
                onClick={() => {
                  preview();
                  go(0);
                }}
              >
                Explorar demonstração
              </button>
            )}
          </section>
        ) : !t ? (
          <section>
            <h2>Para onde vamos?</h2>
            <p>Crie sua viagem para começar a planejar.</p>
            <button className="primary" onClick={add}>
              Criar viagem
            </button>
            <button
              onClick={() => {
                preview();
                go(0);
              }}
            >
              Ver demonstração
            </button>
          </section>
        ) : (
          <>
            {page === 10 && (
              <Agenda
                key={t.id + t.start + t.end}
                t={t}
                commit={update}
                pay={(link) => open({ type: "expense", link })}
              />
            )}
            {page === 7 && (
              <Routes
                key={t.id + JSON.stringify(t.route) + t.from + t.to}
                t={t}
                update={update}
                manual={() => open({ type: "trip", trip: t, manual: true })}
              />
            )}
            {page === 0 && (
              <>
                {mobile ? (
                  <MobileOverview
                    t={t}
                    trips={() => navigate(1)}
                    map={() => navigate(7)}
                  />
                ) : (
                  <>
                    <Hero
                      t={t}
                      edit={() => open({ type: "trip", trip: t })}
                      fuel={() => go(2)}
                      map={() => {
                        go(7);
                        window.scrollTo(0, 0);
                      }}
                    />
                    <Stats t={t} />
                  </>
                )}
                <Preview t={t} open={() => navigate(10)} />
                {expenses}
              </>
            )}
            {page === 1 && (
              <div className="travelGrid">
                {db.trips.map((v) => (
                  <section className="travelCard" key={v.id}>
                    <div
                      className="travelArt"
                      data-cover={coverFor(v.to)}
                      aria-hidden="true"
                    />
                    <div className="row">
                      <h2>{v.name}</h2>
                      <button
                        aria-label="Editar viagem"
                        onClick={() => open({ type: "trip", trip: v })}
                      >
                        <Pencil />
                      </button>
                      <button
                        aria-label="Excluir viagem"
                        onClick={() => {
                          if (
                            confirm(
                              "Excluir a viagem e todos os seus registros?",
                            )
                          ) {
                            const trips = db.trips.filter((x) => x !== v);
                            save({
                              ...db,
                              trips,
                              active: v === t ? trips[0]?.id || "" : t.id,
                            });
                          }
                        }}
                      >
                        <Trash2 />
                      </button>
                    </div>
                    <p>
                      {v.from} → {v.to} · {dt(v.start)} – {dt(v.end)} ·{" "}
                      {br(v.budget)}
                    </p>
                    {(v.fuel.car || v.note) && (
                      <p>
                        {v.fuel.car} {v.note}
                      </p>
                    )}
                    <button className="green" onClick={() => choose(v.id)}>
                      {v === t ? "Ativa · Ver resumo" : "Ativar viagem"}
                    </button>
                  </section>
                ))}
              </div>
            )}
            {page === 2 && (
              <>
                <button
                  className="green"
                  onClick={() => open({ type: "trip", trip: t })}
                >
                  Editar distância da viagem
                </button>
                <FuelForm key={JSON.stringify(t)} t={t} save={update} />
              </>
            )}
            {page === 3 && (
              <>
                <Stats t={t} />
                <section>
                  <h2>Previsões</h2>
                  <p>
                    Orçamento menos previsões ·{" "}
                    {br(t.budget - totals(t).planned)}
                  </p>
                  <div className="actions">
                    <button
                      className="green"
                      onClick={() => open({ type: "cat" })}
                    >
                      + Categoria
                    </button>
                    {calculate(t) &&
                      !t.plans.some((p) => p.cat === t.cats[0]) && (
                        <button
                          onClick={() =>
                            update({
                              ...t,
                              plans: [
                                ...t.plans,
                                {
                                  id: crypto.randomUUID(),
                                  cat: t.cats[0],
                                  title: "Combustível estimado",
                                  value: calculate(t)!.cost,
                                  note: "",
                                  people: t.people,
                                },
                              ],
                            })
                          }
                        >
                          Incluir combustível
                        </button>
                      )}
                  </div>
                  {t.cats.map((c, i) => (
                    <div key={c} className="group">
                      <div className="row">
                        <b>{c}</b>
                        <small>
                          {br(sum(t.plans.filter((p) => p.cat === c)))}
                        </small>
                        <button
                          aria-label={"Planejar " + c}
                          onClick={() =>
                            open({
                              type: "plan",
                              item: {
                                id: crypto.randomUUID(),
                                cat: c,
                                title: c,
                                value: 0,
                                note: "",
                                people: 1,
                              },
                            })
                          }
                        >
                          <Plus />
                        </button>
                      </div>
                      <details>
                        <summary
                          className={
                            t.limits[i] &&
                            sum(t.expenses.filter((e) => e.cat === c)) >
                              t.limits[i]
                              ? "warn"
                              : "green"
                          }
                        >
                          {t.limits[i]
                            ? "Limite " +
                              br(t.limits[i]) +
                              " · Gasto " +
                              br(sum(t.expenses.filter((e) => e.cat === c)))
                            : "Definir limite"}
                        </summary>
                        <form
                          className="row"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const limits = t.cats.map(
                              (_, k) => t.limits[k] || 0,
                            );
                            limits[i] = Math.round(
                              Number(
                                new FormData(e.currentTarget).get("limit"),
                              ) * 100,
                            );
                            update({ ...t, limits });
                            e.currentTarget
                              .closest("details")
                              ?.removeAttribute("open");
                          }}
                        >
                          <label>
                            Limite em R$ (zero remove)
                            <input
                              key={t.limits[i] || 0}
                              name="limit"
                              type="number"
                              min="0"
                              max="1000000000"
                              step="0.01"
                              defaultValue={(t.limits[i] || 0) / 100}
                            />
                          </label>
                          <button>Salvar limite</button>
                        </form>
                      </details>
                      {t.plans
                        .filter((p) => p.cat === c)
                        .map((p) => (
                          <div className="row" key={p.id}>
                            <button
                              onClick={() => open({ type: "plan", item: p })}
                            >
                              {p.title} · {br(p.value)} <Pencil />
                            </button>
                            {t.expenses.some((e) => e.plan === p.id) ? (
                              <small className="green">Pago</small>
                            ) : (
                              <button
                                className="green"
                                onClick={() =>
                                  open({ type: "expense", link: p })
                                }
                              >
                                Registrar pagamento
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  ))}
                </section>
              </>
            )}
            {page === 4 && (
              <>
                {!mobile && <Stats t={t} />}
                <section>
                  <div className="row">
                    <h2>Gasto hoje</h2>
                    <b>
                      {br(sum(t.expenses.filter((e) => e.date === today())))}
                    </b>
                  </div>
                  <details open={!mobile || Boolean(q || cat || date || pay)}>
                    <summary>Pesquisar e filtrar</summary>
                    <div className="grid2">
                      <input
                        aria-label="Pesquisar"
                        placeholder="Pesquisar despesas"
                        value={q}
                        onChange={(e) => search(e.target.value)}
                      />
                      <input
                        aria-label="Filtrar dia"
                        type="date"
                        value={date}
                        onChange={(e) => day(e.target.value)}
                      />
                      <select
                        aria-label="Filtrar categoria"
                        value={cat}
                        onChange={(e) => filter(e.target.value)}
                      >
                        <option value="">Todas as categorias</option>
                        {t.cats.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                      <select
                        aria-label="Filtrar pagamento"
                        value={pay}
                        onChange={(e) => method(e.target.value)}
                      >
                        <option value="">Todos os pagamentos</option>
                        {payments.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <button onClick={reset}>Limpar filtros</button>
                  </details>
                </section>
                {expenses}
                <Methods t={t} />
              </>
            )}
            {page === 5 && (
              <>
                <button
                  className="green controls"
                  onClick={() => download("despesas.csv", csv(t))}
                >
                  Exportar despesas CSV
                </button>
                <Report t={t} />
              </>
            )}
          </>
        )}
        {mobile && status === "Salvando…" && (
          <small role="status">{status}</small>
        )}
      </main>
      {box && (
        <Modal
          close={() => open(null)}
          title={
            box.type === "trip"
              ? box.trip
                ? "Editar viagem"
                : "Nova viagem"
              : box.type === "cat"
                ? "Nova categoria"
                : box.type === "plan"
                  ? "Previsão"
                  : "Despesa"
          }
        >
          {box.type === "trip" ? (
            <TripForm
              manual={box.manual}
              t={box.trip || fresh()}
              save={(a) => {
                if (box.trip) {
                  update(a);
                  if (a.pendingMap) go(7);
                } else if (
                  save(
                    {
                      ...empty,
                      active: a.id,
                      trips: [a, ...(demo ? personal().trips : db.trips)],
                    },
                    true,
                  )
                ) {
                  open(null);
                  go(a.pendingMap ? 7 : 0);
                  window.scrollTo(0, 0);
                  reset();
                }
              }}
            />
          ) : box.type === "cat" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const c = String(
                  new FormData(e.currentTarget).get("cat"),
                ).trim();
                if (
                  !c ||
                  t.cats.some((x) => x.toLowerCase() === c.toLowerCase())
                )
                  return alert("Use um nome novo.");
                update({ ...t, cats: [...t.cats, c] });
              }}
            >
              <label>
                Nome
                <input required maxLength={150} name="cat" />
              </label>
              <button className="primary">Adicionar categoria</button>
            </form>
          ) : (
            <>
              <ItemForm
                t={t}
                item={box.item}
                link={box.link}
                planned={box.type === "plan"}
                save={update}
              />
              {box.item && [...t.expenses, ...t.plans].includes(box.item) && (
                <button className="warn" onClick={removeItem}>
                  Excluir registro
                </button>
              )}
            </>
          )}
        </Modal>
      )}
      {tour.index !== null && (
        <Tour
          index={tour.index}
          mobile={mobile}
          move={tour.move}
          finish={tour.finish}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <Entry
    renderApp={(exit) => <App key={exit ? "demo" : "app"} exitDemo={exit} />}
  />,
);
