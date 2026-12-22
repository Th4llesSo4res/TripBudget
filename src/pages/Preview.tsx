import { useState, useEffect } from "react";
import {
  BedDouble,
  Mountain,
  Utensils,
  MapPin,
  ChevronRight,
} from "lucide-react";
import { preview } from "../services/preview";
import { today } from "../utils/format";
import type { Trip } from "../types/model";
import "./preview.css";

export function Preview({ t, open }: { t: Trip; open: () => void }) {
  const [now, setNow] = useState(today);
  useEffect(() => {
    const refresh = () => setNow(today());
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const { day, stay, places, more } = preview(t, now);
  const date = new Date(day + "T12:00:00").toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
  });
  return (
    <button type="button" className="agendaPreview" onClick={open}>
      <span className="apTitle">
        <strong>Meu roteiro</strong>
        <span>
          {day === now ? "Hoje · " : ""}
          {date}
        </span>
      </span>
      {(stay ? [stay, ...places] : places).map((v) => {
        const hotel = v.kind === "Hospedagem";
        const Icon = {
          Hospedagem: BedDouble,
          Restaurante: Utensils,
          Atrativo: Mountain,
          Outro: MapPin,
        }[v.kind];
        return (
          <span className="apPlace" key={v.id}>
            {v.photo ? (
              <img src={v.photo} alt="" />
            ) : (
              <span className="apIcon">
                <Icon />
              </span>
            )}
            <span>
              <small>
                {hotel ? "Hospedagem" : v.kind}
                {!hotel && v.status === "Visitado" ? " · Visitado" : ""}
              </small>
              <strong>{v.name}</strong>
            </span>
            {!hotel && v.time && <time>{v.time}</time>}
          </span>
        );
      })}
      {!places.length && (
        <span className="apEmpty">Nenhuma parada planejada para este dia.</span>
      )}
      <span className="apLink">
        {more > 0 && (
          <small>
            +{more} {more === 1 ? "parada" : "paradas"}
          </small>
        )}
        Ver roteiro completo <ChevronRight />
      </span>
    </button>
  );
}
