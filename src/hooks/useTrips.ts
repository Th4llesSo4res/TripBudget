import { useEffect, useRef, useState } from "react";
import {
  configured,
  local,
  connect,
  cachedSession,
} from "../repositories/storage";
import { empty, sample as original } from "../data/start";
import { schema, type Data } from "../types/model";
import { decideSync } from "../services/sync";

type Cloud = Awaited<ReturnType<typeof connect>>;
const pending = "Local • envio pendente. Mantenha o app aberto ao reconectar.";
const conflict =
  "Conflito • a nuvem tem outra versão. Exporte o backup local antes de continuar.";
const offline = "Sem conexão • usando a viagem salva neste aparelho.";
export function useTrips(exitDemo?: () => void) {
  const [db, set] = useState(empty),
    [demo, show] = useState(false),
    [status, msg] = useState("Carregando…"),
    [ready, start] = useState(false);
  const [account, setAccount] = useState<Cloud | null>(null);
  const cloud = useRef<Cloud | null>(null),
    key = useRef("tripbudget.v1"),
    last = useRef(""),
    owner = useRef(""),
    sending = useRef(false),
    active = useRef(true),
    revision = useRef<string | null>(null);
  function remember(c: Cloud) {
    cloud.current = c;
    setAccount(c);
    owner.current = c.id;
    key.current = "tripbudget.v1." + c.id;
  }
  function setRevision(n: number) {
    if (!Number.isSafeInteger(n) || n < 0) throw Error();
    localStorage.setItem(key.current + ".revision", String(n));
    revision.current = String(n);
  }
  function unchanged() {
    const k = key.current;
    return (
      (localStorage.getItem(k) || "") === last.current &&
      (!owner.current ||
        (cachedSession()?.id === owner.current &&
          localStorage.getItem(k + ".revision") === revision.current))
    );
  }
  async function sync() {
    if (!owner.current || sending.current || !active.current) return;
    const k = key.current,
      flag = k + ".pending";
    if (!navigator.onLine) {
      msg(localStorage.getItem(flag) ? pending : offline);
      return;
    }
    sending.current = true;
    try {
      if (!unchanged()) {
        msg("Outra sessão • recarregue a página.");
        return;
      }
      let c = cloud.current;
      if (!c) {
        c = await connect(owner.current);
        if (!active.current) {
          c.dispose();
          return;
        }
        remember(c);
      }
      if (!unchanged()) {
        msg("Outra sessão • recarregue a página.");
        return;
      }
      if (!localStorage.getItem(flag)) {
        msg(
          String(c.revision) === revision.current
            ? c.label
            : "Nuvem • recarregue para obter a versão mais recente.",
        );
        return;
      }
      while (active.current && localStorage.getItem(flag)) {
        if (!unchanged()) {
          msg("Outra sessão • recarregue a página.");
          return;
        }
        const snapshot = last.current;
        const action = decideSync(
          revision.current,
          c.revision,
          snapshot,
          JSON.stringify(c.initial),
        );
        if (action === "conflict") {
          msg(conflict);
          return;
        }
        if (action === "send") {
          msg("Salvando…");
          const body = local.read(k);
          const next = await c.save(body, c.revision);
          if (!active.current) return;
          if (!unchanged()) {
            msg("Outra sessão • recarregue a página.");
            return;
          }
          c.revision = next;
          c.initial = body;
        }
        setRevision(c.revision);
        if (snapshot === last.current) {
          localStorage.removeItem(flag);
          msg(c.label);
          return;
        }
      }
    } catch (e) {
      // Re-read the remote revision on retry, including after a lost response.
      cloud.current?.dispose();
      cloud.current = null;
      if (active.current)
        msg(
          String((e as Error)?.message).includes("conflict")
            ? conflict
            : localStorage.getItem(flag)
              ? pending
              : offline,
        );
    } finally {
      sending.current = false;
    }
  }
  useEffect(() => {
    if (exitDemo) {
      set(sample());
      show(true);
      msg("Demonstração");
      start(true);
      return;
    }
    active.current = true;
    (async () => {
      let state: Data;
      if (configured) {
        let c: Cloud | null = null;
        if (navigator.onLine)
          try {
            c = await connect();
          } catch {}
        if (!active.current) {
          c?.dispose();
          return;
        }
        if (c) {
          remember(c);
          const k = key.current;
          if (localStorage.getItem(k + ".pending")) {
            if (!localStorage.getItem(k)) throw Error();
            state = local.read(k);
            revision.current = localStorage.getItem(k + ".revision");
            msg(pending);
          } else {
            state = c.initial;
            local.write(k, state);
            setRevision(c.revision);
            msg(c.label);
          }
        } else {
          const session = cachedSession();
          if (
            !session ||
            !localStorage.getItem("tripbudget.v1." + session.id)
          ) {
            msg(
              "Conecte-se à internet e recarregue para abrir sua conta pela primeira vez.",
            );
            return;
          }
          owner.current = session.id;
          key.current = "tripbudget.v1." + session.id;
          state = local.read(key.current);
          revision.current = localStorage.getItem(key.current + ".revision");
          msg(
            localStorage.getItem(key.current + ".pending") ? pending : offline,
          );
        }
      } else {
        state = local.read(key.current);
        msg("Neste dispositivo");
      }
      last.current = localStorage.getItem(key.current) || "";
      set(state);
      start(true);
      if (cloud.current && localStorage.getItem(key.current + ".pending"))
        void sync();
    })().catch(() =>
      msg(
        "Não foi possível ler os dados. Confira o armazenamento do navegador.",
      ),
    );
    const checkOwner = () => {
      if (owner.current && cachedSession()?.id !== owner.current)
        location.reload();
    };
    window.addEventListener("storage", checkOwner);
    const resume = () => {
      if (owner.current && !document.hidden) void sync();
    };
    const down = () => {
      if (owner.current)
        msg(localStorage.getItem(key.current + ".pending") ? pending : offline);
    };
    window.addEventListener("online", resume);
    window.addEventListener("offline", down);
    document.addEventListener("visibilitychange", resume);
    return () => {
      active.current = false;
      window.removeEventListener("storage", checkOwner);
      cloud.current?.dispose();
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", down);
      document.removeEventListener("visibilitychange", resume);
    };
  }, []);
  function save(d: Data, real = false) {
    try {
      d = schema.parse(d);
      if (!exitDemo && (!demo || real)) {
        const k = key.current;
        if (!unchanged()) {
          alert(
            "A sessão ou os dados mudaram em outra aba. Recarregue antes de continuar.",
          );
          return false;
        }
        if (owner.current && new Blob([JSON.stringify(d)]).size > 7500000) {
          alert("Retire algumas fotos ou trajetos para liberar espaço.");
          return false;
        }
        const flag = k + ".pending",
          existing = localStorage.getItem(flag);
        if (owner.current) localStorage.setItem(flag, "1");
        try {
          local.write(k, d);
        } catch (e) {
          if (!existing) localStorage.removeItem(flag);
          throw e;
        }
        last.current = JSON.stringify(d);
        if (owner.current) void sync();
        show(false);
      }
      set(d);
      return true;
    } catch {
      alert(
        "Não foi possível salvar. Confira os campos e o espaço disponível.",
      );
      return false;
    }
  }
  // Resolve only after the user has exported the exact pending snapshot.
  async function useRemote(backup: string) {
    if (
      status !== conflict ||
      !navigator.onLine ||
      sending.current ||
      !unchanged()
    )
      return false;
    if (backup !== last.current) return false;
    if (
      !confirm(
        "Confirmou que o backup foi baixado? Trocar as viagens deste aparelho pelas da nuvem? Os gastos exclusivos deste aparelho ficarão apenas no arquivo exportado.",
      )
    )
      return true;
    sending.current = true;
    const before = last.current;
    try {
      cloud.current?.dispose();
      cloud.current = null;
      const fresh = await connect(owner.current);
      if (!unchanged() || !active.current || last.current !== before) {
        fresh.dispose();
        return false;
      }
      remember(fresh);
      local.write(key.current, fresh.initial);
      setRevision(fresh.revision);
      last.current = JSON.stringify(fresh.initial);
      localStorage.removeItem(key.current + ".pending");
      set(fresh.initial);
      show(false);
      msg(fresh.label);
      return true;
    } catch {
      return false;
    } finally {
      sending.current = false;
    }
  }
  return {
    useRemote,
    account,
    personal: () => (exitDemo ? empty : local.read(key.current)),
    db,
    demo,
    status,
    ready,
    save,
    sync,
    preview: () => {
      set(sample());
      show(true);
    },
    leave:
      exitDemo ??
      (() => {
        set(local.read(key.current));
        show(false);
      }),
  };
}
import itinerary from "../data/demo-route.json";
import { applyRoute, routeSchema } from "../services/routes";
function sample() {
  const d = original();
  d.trips[0] = applyRoute(
    { ...d.trips[0], more: 0 },
    routeSchema.parse(itinerary),
  );
  return d;
}
