import { useRef, useEffect, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Journey, Position, Place } from "../services/routes";
import { LocateFixed, Scan } from "lucide-react";
export function TravelMap({
  route,
  preview = false,
  onPick,
  focus,
  pins,
}: {
  route?: Journey;
  preview?: boolean;
  onPick?: (p: Position) => void;
  focus?: Place;
  pins?: { name: string; pos: Position; label: string }[];
}) {
  const element = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    fit = useRef(() => {});
  const [failed, error] = useState(false),
    [gps, watch] = useState(false),
    [notice, info] = useState("");
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    const m = L.map(element.current!, {
      attributionControl: true,
      zoomControl: !preview,
      dragging: !preview,
      scrollWheelZoom: false,
      touchZoom: !preview,
      doubleClickZoom: !preview,
      keyboard: !preview,
      boxZoom: !preview,
      minZoom: 2,
      maxZoom: 19,
    }).setView([-15.8, -49], 5);
    map.current = m;
    m.attributionControl.setPrefix(false);
    const layer = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Corrigir mapa</a>',
        maxZoom: 19,
        referrerPolicy: "strict-origin-when-cross-origin",
      },
    ).addTo(m);
    layer.on("tileerror", () => error(true));
    layer.on("tileload", () => error(false));
    m.on("click", (e) =>
      pick.current?.([
        Math.max(-85, Math.min(85, +e.latlng.lat.toFixed(6))),
        +e.latlng.wrap().lng.toFixed(6),
      ]),
    );
    const observer = new ResizeObserver(() => {
      m.invalidateSize();
      fit.current();
    });
    observer.observe(element.current!);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [preview]);
  useEffect(() => {
    const m = map.current!,
      group = L.layerGroup().addTo(m);
    if (route) {
      const w = preview ? 4 : 6;
      L.polyline(route.line, { color: "#fff", weight: w + 4 }).addTo(group);
      const path = L.polyline(route.line, {
        color: "#1167de",
        weight: w,
      }).addTo(group);
      route.points.forEach((p, i) => {
        if (i > route.destination && i === route.points.length - 1) return;
        const title = document.createElement("span");
        title.textContent = p.name;
        L.marker(p.pos, {
          keyboard: !preview,
          interactive: !preview,
          icon: L.divIcon({
            className: "waypoint " + (i === route.destination ? "goal" : ""),
            html: String.fromCharCode(65 + i),
            iconSize: [26, 26],
          }),
        })
          .bindTooltip(title)
          .addTo(group);
      });
      fit.current = () =>
        m.fitBounds(path.getBounds(), {
          padding: [28, 32],
          maxZoom: 15,
          animate: false,
        });
      fit.current();
    } else if (pins?.length) {
      for (const p of pins) {
        const title = document.createElement("span");
        title.textContent = p.name;
        const badge = document.createElement("span");
        badge.textContent = p.label;
        L.marker(p.pos, {
          title: p.name,
          icon: L.divIcon({
            className: "waypoint",
            html: badge,
            iconSize: [26, 26],
          }),
        })
          .bindTooltip(title)
          .addTo(group);
      }
      fit.current = () =>
        m.fitBounds(L.latLngBounds(pins.map((p) => p.pos)), {
          padding: [32, 48],
          maxZoom: 14,
          animate: false,
        });
      fit.current();
    } else fit.current = () => m.setView([-15.8, -49], 5);
    return () => {
      group.remove();
      fit.current = () => {};
    };
  }, [route, preview, pins]);
  useEffect(() => {
    if (!focus || route) return;
    const m = map.current!;
    fit.current = () => m.setView(focus.pos, 13);
    fit.current();
    const pin = L.circleMarker(focus.pos, {
      radius: 9,
      color: "#093356",
      fillColor: "#48e1af",
      fillOpacity: 1,
    }).addTo(m);
    return () => {
      pin.remove();
    };
  }, [focus, route]);
  useEffect(() => {
    if (!gps) return;
    if (!navigator.geolocation) {
      info("Localização indisponível neste navegador.");
      watch(false);
      return;
    }
    let dot: L.CircleMarker | undefined,
      alive = true;
    info("Buscando localização…");
    const id = navigator.geolocation.watchPosition(
      ({ coords: c }) => {
        if (!alive) return;
        const pos: Position = [c.latitude, c.longitude];
        if (!dot) {
          map.current!.setView(pos, 15);
          dot = L.circleMarker(pos, {
            radius: 9,
            color: "white",
            weight: 3,
            fillColor: "#1476f2",
            fillOpacity: 1,
          }).addTo(map.current!);
        }
        dot.setLatLng(pos);
        info(
          "Localização ativa · precisão de " + Math.round(c.accuracy) + " m",
        );
      },
      () => {
        if (alive) {
          info("Sem localização. Verifique a permissão do navegador.");
          watch(false);
        }
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(id);
      dot?.remove();
    };
  }, [gps]);
  return (
    <div
      className={
        "mapPane " + (preview ? "compact" : "") + (onPick ? " marking" : "")
      }
    >
      <div
        className="cartography"
        ref={element}
        aria-label={
          route
            ? "Mapa do trajeto"
            : pins?.length
              ? "Lugares do dia"
              : "Mapa para marcar pontos"
        }
      />
      {failed && (
        <small className="mapWarning">Fundo do mapa indisponível</small>
      )}
      {!preview && (
        <>
          <div className="mapButtons">
            <button
              type="button"
              title="Enquadrar trajeto"
              aria-label="Enquadrar trajeto"
              onClick={() => fit.current()}
            >
              <Scan />
            </button>
            <button
              type="button"
              aria-pressed={gps}
              onClick={() => {
                watch(!gps);
                info("");
              }}
            >
              <LocateFixed />
              {gps ? "Desligar GPS" : "Minha posição"}
            </button>
          </div>
          {notice && (
            <small role="status" className="gpsStatus">
              {notice}
            </small>
          )}
        </>
      )}
    </div>
  );
}
