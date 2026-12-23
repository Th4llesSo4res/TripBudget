import { useEffect, useRef, useState } from "react";
import type { connect } from "../repositories/storage";
type Account = Awaited<ReturnType<typeof connect>>;
export function useTour(account: Account | null, available: boolean) {
  const [index, move] = useState<number | null>(null);
  const started = useRef(false);
  const key = account ? "tripbudget.tour." + account.id : "";
  useEffect(() => {
    if (!account || account.anonymous || started.current || !available) return;
    started.current = true;
    if (account.tourDone) localStorage.setItem(key, "done");
    else if (!localStorage.getItem(key)) move(0);
  }, [account, available, key]);
  useEffect(() => {
    if (!account || account.anonymous) return;
    const retry = () => {
      if (localStorage.getItem(key) === "pending") void persist(account, key);
    };
    retry();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [account, key]);
  function finish() {
    move(null);
    if (!account || account.anonymous || localStorage.getItem(key) === "done")
      return;
    localStorage.setItem(key, "pending");
    void persist(account, key);
  }
  return { index, move, finish };
}
async function persist(account: Account, key: string) {
  if (!navigator.onLine) return;
  try {
    if (await account.markTourDone()) localStorage.setItem(key, "done");
  } catch {
    // Retry the preference on reconnect or the next sign-in.
  }
}
