import type { Trip } from "../types/model.ts";
import { lodging, stops } from "./agenda.ts";

export function preview(t: Trip, now: string) {
  const day = now >= t.start && now <= t.end ? now : t.start;
  const list = stops(t, day, false);
  return {
    day,
    stay: lodging(t, day),
    places: list.slice(0, 3),
    more: Math.max(0, list.length - 3),
  };
}
