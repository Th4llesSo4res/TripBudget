import { useRef, useState, useEffect } from "react";
import { Search, MapPin, Check, Camera } from "lucide-react";
import { Modal } from "../components/Forms";
import { TravelMap } from "../components/TravelMap";
import { lookup } from "../repositories/mapApi";
import {
  type Visit,
  kinds,
  states,
  visitSchema,
  changeVisit,
} from "../services/agenda";
import type { Trip } from "../types/model";
import type { Place } from "../services/routes";
import { br } from "../utils/format";

async function thumbnail(file: Blob) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15000000)
    throw Error();
  const image = await createImageBitmap(file);
  try {
    const c = document.createElement("canvas");
    const ratio = Math.min(1, 360 / image.width, 300 / image.height);
    c.width = Math.max(1, Math.round(image.width * ratio));
    c.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = c.getContext("2d")!;
    ctx.drawImage(image, 0, 0, c.width, c.height);
    for (const quality of [0.82, 0.65, 0.45, 0.26, 0.12]) {
      const data = c.toDataURL("image/jpeg", quality);
      if (data.length <= 36000) return data;
    }
    throw Error();
  } finally {
    image.close();
  }
}
export function VisitEditor({
  t,
  initial,
  close,
  commit,
}: {
  t: Trip;
  initial: Visit;
  close: () => void;
  commit: (t: Trip) => boolean;
}) {
  const [v, set] = useState(initial),
    [include, toggle] = useState(!!initial.plan),
    [choices, list] = useState<Place[]>([]),
    [busy, loading] = useState(false),
    [processing, process] = useState(false),
    [message, say] = useState(""),
    [error, warn] = useState(""),
    [map, show] = useState(false);
  const stay = v.kind === "Hospedagem",
    existing = t.agenda?.some((i) => i.id === v.id);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const patch = (a: Partial<Visit>) => {
    warn("");
    set((x) => ({ ...x, ...a }));
  };
  const pending = useRef<AbortController | null>(null);
  const automatic = useRef(false);
  const [hint, showHint] = useState("");
  const [fetching, setFetching] = useState(false);
  function stopCover() {
    pending.current?.abort();
    pending.current = null;
    setFetching(false);
    showHint("");
  }
  useEffect(() => () => pending.current?.abort(), []);
  async function changeLink(url: string) {
    stopCover();
    const keep = !!v.photo && !automatic.current;
    automatic.current = false;
    patch({ url, photo: keep ? v.photo : "" });
    if (!stay || keep || processing) return;
    let link: URL;
    try {
      link = new URL(url.trim());
    } catch {
      return;
    }
    if (
      !/^https:\/\/(?:www\.)?airbnb\.com(?:\.br)?$/.test(link.origin) ||
      link.username ||
      link.password
    )
      return;
    const id = link.pathname.match(/^\/rooms\/(\d{1,22})\/?$/)?.[1];
    if (!id)
      return showHint(
        "Para buscar a capa, abra o anúncio e copie o link com /rooms/ e o número.",
      );
    const c = new AbortController();
    pending.current = c;
    const timer = setTimeout(() => c.abort(), 9000);
    setFetching(true);
    showHint("Buscando a capa do Airbnb…");
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (c.signal.aborted) return;
      const r = await fetch("/api/airbnb?id=" + id, { signal: c.signal });
      if (!r.ok) throw Error();
      const photo = await thumbnail(await r.blob());
      if (c.signal.aborted) return;
      automatic.current = true;
      set((x) => ({ ...x, photo }));
      showHint("Capa encontrada. Você pode trocar a foto.");
    } catch {
      if (pending.current === c)
        showHint("Capa indisponível. Escolha uma foto ou salve sem imagem.");
    } finally {
      clearTimeout(timer);
      if (pending.current === c) setFetching(false);
    }
  }
  function cancel() {
    request.current?.abort();
    loading(false);
    list([]);
    say("");
  }
  async function search() {
    cancel();
    const query = v.address.trim() || [v.name, t.to].join(", ");
    if (!v.address.trim() && !v.name.trim())
      return say("Informe o nome do lugar ou o endereço.");
    const c = new AbortController();
    request.current = c;
    loading(true);
    try {
      const results = await lookup(query, c.signal);
      if (c.signal.aborted) return;
      list(results);
      say(
        results.length
          ? "Escolha o resultado correto."
          : "Nada encontrado. Tente outro endereço ou marque no mapa.",
      );
    } catch {
      if (!c.signal.aborted)
        say(
          "Busca indisponível. Você pode marcar no mapa ou salvar sem localização.",
        );
    } finally {
      if (!c.signal.aborted) loading(false);
    }
  }
  function save(remove = false) {
    const item = {
      ...v,
      until: stay ? v.until : v.day,
      endTime: stay ? v.endTime : "",
      url: v.url.trim(),
    };
    if (!remove) {
      if (!visitSchema.safeParse(item).success)
        return warn("Confira o nome, as datas e o link HTTPS.");
      if (
        stay &&
        v.status !== "Cancelado" &&
        t.agenda?.some(
          (x) =>
            x.id !== v.id &&
            x.kind === "Hospedagem" &&
            x.status !== "Cancelado" &&
            x.day <= v.until &&
            x.until >= v.day,
        )
      )
        return warn(
          "Já existe hospedagem nessas datas. Edite a hospedagem atual ou escolha outro período.",
        );
      if (
        stay &&
        v.day === v.until &&
        v.time &&
        v.endTime &&
        v.time > v.endTime
      )
        return warn("Confira o horário de saída.");
    }
    const next = changeVisit(t, item, include, remove);
    const changes = [
      remove ? "Excluir este lugar?" : "",
      initial.plan && !next.plans.some((p) => p.id === initial.plan)
        ? "A previsão será removida. Pagamentos já feitos serão mantidos."
        : "",
      (next.days?.length ?? 0) < (t.days?.length ?? 0)
        ? "Será preciso recalcular os trajetos afetados."
        : "",
    ].filter(Boolean);
    if (changes.length && !confirm(changes.join(" "))) return;
    if (commit(next)) close();
  }
  const focus: Place | undefined = v.pos
    ? { name: v.name, pos: v.pos }
    : t.route?.points[t.route.destination];
  return (
    <Modal
      title={
        existing
          ? "Editar lugar"
          : stay
            ? "Adicionar hospedagem"
            : "Adicionar lugar"
      }
      close={close}
    >
      <form
        className="visitForm"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="grid2">
          <label>
            Tipo
            <select
              value={v.kind}
              onChange={(e) => {
                stopCover();
                patch({ kind: e.target.value as Visit["kind"] });
              }}
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              value={v.status}
              onChange={(e) =>
                patch({ status: e.target.value as Visit["status"] })
              }
            >
              {states.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Nome do lugar
          <input
            required
            maxLength={150}
            placeholder={stay ? "Ex. Fazenda Aum" : "Ex. Santuário Vagafogo"}
            value={v.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <div className="grid2">
          <label>
            {stay ? "Check-in" : "Dia"}
            <input
              type="date"
              required
              min={t.start}
              max={t.end}
              value={v.day}
              onChange={(e) =>
                patch({
                  day: e.target.value,
                  until: e.target.value > v.until ? e.target.value : v.until,
                })
              }
            />
          </label>
          <label>
            Horário
            <input
              type="time"
              value={v.time}
              onChange={(e) => patch({ time: e.target.value })}
            />
          </label>
          {stay && (
            <>
              <label>
                Check-out
                <input
                  type="date"
                  required
                  min={v.day}
                  max={t.end}
                  value={v.until}
                  onChange={(e) => patch({ until: e.target.value })}
                />
              </label>
              <label>
                Saída
                <input
                  type="time"
                  value={v.endTime}
                  onChange={(e) => patch({ endTime: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
        <label>
          Endereço ou nome para busca
          <input
            maxLength={250}
            placeholder={t.to}
            value={v.address}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
            }}
            onChange={(e) => {
              cancel();
              patch({ address: e.target.value, pos: undefined });
            }}
          />
        </label>
        <div className="row">
          <button
            type="button"
            className="green"
            disabled={busy}
            onClick={search}
          >
            <Search />
            {busy ? "Buscando…" : "Buscar"}
          </button>
          <button type="button" onClick={() => show(!map)}>
            <MapPin />
            {map ? "Fechar mapa" : "Marcar no mapa"}
          </button>
        </div>
        <small>
          A busca envia o texto ao Photon. Para um endereço privado, marque o
          ponto no mapa.
        </small>
        {message && <p role="status">{message}</p>}
        {choices.map((p) => (
          <button
            key={p.pos.join()}
            type="button"
            className="placeChoice"
            onClick={() => {
              cancel();
              patch({ address: p.name, pos: p.pos });
              show(true);
            }}
          >
            {p.name}
          </button>
        ))}
        {map && (
          <>
            <p>
              Toque no local de chegada para confirmar o ponto. O centro inicial
              do mapa é apenas uma referência.
            </p>
            <TravelMap
              focus={focus}
              onPick={(pos) => {
                cancel();
                patch({ pos });
              }}
            />
          </>
        )}
        {v.pos && (
          <div className="row">
            <small className="green">
              <Check style={{ display: "inline" }} />{" "}
              {v.pos.map((x) => x.toFixed(5)).join(", ")}
            </small>
            <button type="button" onClick={() => patch({ pos: undefined })}>
              Remover ponto
            </button>
          </div>
        )}
        <label>
          {stay
            ? "Link do anúncio do Airbnb ou da hospedagem"
            : "Link do local"}
          <input
            type="url"
            maxLength={2048}
            placeholder="https://"
            value={v.url}
            onChange={(e) => void changeLink(e.target.value)}
          />
        </label>
        {stay && (
          <small>
            Use o anúncio público. Evite links privados de reserva ou códigos de
            acesso.
          </small>
        )}
        {hint && <small role="status">{hint}</small>}
        <label className="photoLabel">
          <Camera /> Foto para miniatura
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={processing}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              stopCover();
              process(true);
              try {
                const photo = await thumbnail(f);
                automatic.current = false;
                patch({ photo });
              } catch {
                warn("Escolha uma foto JPG, PNG ou WebP de até 15 MB.");
              } finally {
                process(false);
              }
            }}
          />
        </label>
        {v.photo && (
          <div className="row">
            <img className="visitImage" src={v.photo} alt="Prévia" />
            <button
              type="button"
              onClick={() => {
                stopCover();
                automatic.current = false;
                patch({ photo: "" });
              }}
            >
              Remover foto
            </button>
          </div>
        )}
        <label>
          Valor total do grupo (R$)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="1000000000"
            step=".01"
            placeholder="0,00"
            defaultValue={v.price ? v.price / 100 : ""}
            onChange={(e) =>
              patch({ price: Math.round(+e.target.value * 100) })
            }
          />
        </label>
        {v.price > 0 && v.status !== "Cancelado" && (
          <label className="check">
            <input
              type="checkbox"
              checked={include}
              onChange={() => toggle(!include)}
            />
            Incluir {br(v.price)} no planejamento
          </label>
        )}
        <label>
          Observações
          <textarea
            rows={2}
            maxLength={1200}
            value={v.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </label>
        {error && (
          <p className="warn" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={processing || fetching || busy}>
          {processing || fetching ? "Preparando foto…" : "Salvar lugar"}
        </button>
        {existing && (
          <button type="button" className="warn" onClick={() => save(true)}>
            Excluir lugar
          </button>
        )}
      </form>
    </Modal>
  );
}
