import { useState, useEffect, useRef } from "react";
import { configured, local, connect } from "../repositories/storage";
import { empty, sample as original } from "../data/start";
import { schema, type Data } from "../types/model";
export function useTrips() {
  const [db, set] = useState(empty),
    [demo, show] = useState(false),
    [status, msg] = useState("Carregando…"),
    [ready, start] = useState(false);
  const [account, setAccount] = useState<Awaited<
    ReturnType<typeof connect>
  > | null>(null);
  const cloud = useRef<Awaited<ReturnType<typeof connect>> | null>(null),
    key = useRef("tripbudget.v1"),
    queue = useRef(Promise.resolve()),
    last = useRef("");
  useEffect(() => {
    (async () => {
      let state: Data;
      if (configured) {
        try {
          const c = await connect();
          key.current += "." + c.id;
          setAccount(c);
          if (localStorage.getItem(key.current + ".pending")) {
            cloud.current = c;
            msg(
              "Local • envio pendente. A próxima edição substituirá a cópia da nuvem.",
            );
            state = local.read(key.current);
          } else {
            cloud.current = c;
            state = c.initial;
            local.write(key.current, state);
            msg(c.label);
          }
        } catch {
          setAccount(null);
          cloud.current = null;
          key.current = "tripbudget.offline";
          state = local.read(key.current);
          msg("Local separado • nuvem indisponível");
        }
      } else {
        state = local.read(key.current);
        msg("Neste dispositivo");
      }
      last.current = localStorage.getItem(key.current) || "";
      if (!state.trips.length && cloud.current?.anonymous !== false) {
        show(true);
        state = sample();
      }
      set(state);
      start(true);
    })().catch(() =>
      msg(
        "Não foi possível ler os dados. Verifique o armazenamento do navegador.",
      ),
    );
    return () => cloud.current?.dispose();
  }, []);
  function save(d: Data, real = false) {
    try {
      d = schema.parse(d);
      if (!demo || real) {
        const k = key.current;
        if ((localStorage.getItem(k) || "") !== last.current) {
          alert("Dados alterados em outra aba. Recarregue antes de continuar.");
          return false;
        }
        if (
          cloud.current &&
          status.startsWith("Local •") &&
          !confirm("Enviar a cópia local e substituir a cópia na nuvem?")
        )
          return false;
        if (cloud.current && new Blob([JSON.stringify(d)]).size > 7500000) {
          alert(
            "Limite do backup atingido. Retire algumas fotos ou trajetos antes de continuar.",
          );
          return false;
        }
        const pending = k + ".pending";
        const existing = localStorage.getItem(pending);
        if (cloud.current) localStorage.setItem(pending, "1");
        try {
          local.write(k, d);
        } catch (e) {
          if (!existing) localStorage.removeItem(pending);
          throw e;
        }

        last.current = JSON.stringify(d);
        if (cloud.current) {
          msg("Salvando…");
          const next = queue.current
            .then(async () => {
              if (!cloud.current) return;
              await cloud.current.save(d);
              if (queue.current === next) {
                localStorage.removeItem(k + ".pending");
                msg(cloud.current.label);
              }
            })
            .catch(() => {
              cloud.current = null;
              msg("Local • envio pendente. Faça backup.");
            });
          queue.current = next;
        }
        show(false);
      }
      set(d);
      return true;
    } catch {
      alert(
        "Não foi possível salvar. Confira os campos, as datas e o espaço disponível.",
      );
      return false;
    }
  }
  return {
    account,
    personal: () => local.read(key.current),
    db,
    demo,
    status,
    ready,
    save,
    preview: () => {
      set(sample());
      show(true);
    },
    leave: () => {
      set(local.read(key.current));
      show(false);
    },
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
