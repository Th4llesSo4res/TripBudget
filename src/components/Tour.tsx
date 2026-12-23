import { useLayoutEffect, useRef } from "react";
import {
  MountainSnow,
  MapPinned,
  Map,
  Fuel,
  CalendarDays,
  ListChecks,
  ChartPie,
  ArrowRight,
  Check,
} from "lucide-react";
import { destination, steps } from "../services/tour";
import "./tour.css";

export function Tour({
  index,
  mobile,
  move,
  finish,
}: {
  index: number;
  mobile: boolean;
  move: (i: number) => void;
  finish: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null),
    card = useRef<HTMLDivElement>(null),
    ring = useRef<HTMLDivElement>(null);
  const { title, text } = steps[index],
    last = index === steps.length - 1;
  const { id, path } = destination(index, mobile);
  const Icon = [
    MountainSnow,
    MapPinned,
    Map,
    Fuel,
    CalendarDays,
    ListChecks,
    ChartPie,
  ][index];
  useLayoutEffect(() => {
    const d = modal.current!,
      old = document.body.style.overflow;
    const initialY = window.scrollY;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = old;
      window.scrollTo(0, initialY);
    };
  }, []);
  useLayoutEffect(() => {
    const panel = card.current!,
      spot = ring.current!,
      root = modal.current!;
    const target = document.querySelector<HTMLElement>(
      '[data-tour="' + id + '"]',
    );
    function place() {
      const w = root.clientWidth,
        h = root.clientHeight;
      const size = panel.offsetWidth;
      let x = (w - size) / 2,
        y = 0;
      panel.style.maxHeight = h - 32 + "px";
      spot.hidden = true;
      if (index && target) {
        const rect = target.getBoundingClientRect();
        if (h < 520 && target.closest(".moreList")) {
          if (Math.abs(rect.top - 12) > 1) window.scrollBy(0, rect.top - 12);
        } else if (
          rect.top < 8 ||
          rect.bottom > h - (target.closest(".moreList") ? 100 : 8)
        )
          target.scrollIntoView({ block: "center", behavior: "instant" });
        const r = target.getBoundingClientRect();
        const above = r.top - 30,
          below = h - r.bottom - 30;
        if (!mobile && w - r.right > size + 42) {
          x = r.right + 22;
          y = r.top + (r.height - panel.offsetHeight) / 2;
        } else if (Math.max(above, below) > 142) {
          const up = above > below;
          panel.style.maxHeight = (up ? above : below) + "px";
          y = up ? r.top - panel.offsetHeight - 18 : r.bottom + 18;
        } else {
          panel.style.left = x + "px";
          panel.style.top = (h - panel.offsetHeight) / 2 + "px";
          return;
        }
        Object.assign(spot.style, {
          left: r.left - 3 + "px",
          top: r.top - 3 + "px",
          width: r.width + 6 + "px",
          height: r.height + 6 + "px",
        });
        spot.hidden = false;
      } else y = (h - panel.offsetHeight) / 2;
      panel.style.left = x + "px";
      panel.style.top =
        Math.max(12, Math.min(y, h - panel.offsetHeight - 12)) + "px";
    }
    panel.scrollTop = 0;
    place();
    const observer = new ResizeObserver(place);
    observer.observe(root);
    if (target) observer.observe(target);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [index, mobile, id]);
  return (
    <dialog
      ref={modal}
      className="guide"
      aria-labelledby="guide-title"
      aria-describedby="guide-copy"
      onCancel={(e) => {
        e.preventDefault();
        finish();
      }}
    >
      <div className="guideRing" ref={ring} aria-hidden="true" />
      <div className="guideCard" ref={card}>
        <div className="guideTop">
          <span>
            <Icon />
          </span>
          <b>{index ? " " + path : "TripBudget"}</b>
          <small>
            {index + 1} de {steps.length}
          </small>
        </div>
        <div className="guideProgress" aria-hidden="true">
          {steps.map((s, i) => (
            <i key={s.target} className={i <= index ? "filled" : ""} />
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2 id="guide-title">{title}</h2>
          <p id="guide-copy">
            {text}
            {id === 3 && mobile
              ? " No celular, use o botão + para lançar a despesa."
              : ""}
          </p>
        </div>
        <div className="guideActions">
          {!last && <button onClick={finish}>Pular tutorial</button>}
          {index > 0 && <button onClick={() => move(index - 1)}>Voltar</button>}
          <button
            className="primary"
            autoFocus
            onClick={() => (last ? finish() : move(index + 1))}
          >
            {last ? "Concluir" : "Próximo"}
            {last ? <Check /> : <ArrowRight />}
          </button>
        </div>
      </div>
    </dialog>
  );
}
