import { cachedOwner } from "../services/sync";
import { googleProfile } from "../services/profile";
import { startGoogle, finishGoogle, intent } from "./google";
import { schema, type Data } from "../types/model";
import { empty } from "../data/start";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = !!(url && key);
export const local = {
  read: (k: string) =>
    schema.parse(JSON.parse(localStorage.getItem(k) || JSON.stringify(empty))),
  write: (k: string, d: Data) =>
    localStorage.setItem(k, JSON.stringify(schema.parse(d))),
};
export function cachedSession() {
  if (!configured || intent()) return null;
  const ref = new URL(url).hostname.split(".")[0];
  return cachedOwner(localStorage.getItem("sb-" + ref + "-auth-token"));
}
async function initClient() {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(url, key, {
    auth: { flowType: "pkce", detectSessionInUrl: false },
  });
}
let client: ReturnType<typeof initClient> | undefined;
export const authClient = () => (client ??= initClient());
export async function connect(expectedOwner?: string) {
  const db = await authClient();
  const {
    data: { session },
    error,
  } = await db.auth.getSession();
  if (error) throw error;
  let current = session?.user;
  if (intent() === current?.id && current) {
    const refreshed = await db.auth.refreshSession();
    if (!refreshed.error && refreshed.data.user) current = refreshed.data.user;
  }
  if (expectedOwner && current?.id !== expectedOwner)
    throw Error("Sessão alterada");
  const notice = finishGoogle(current ?? null);
  const user = current;
  if (!user) {
    if (!expectedOwner && !cachedSession()) location.reload();
    throw Error("Sessão encerrada");
  }
  const { data, error: err } = await db
    .from("budgets")
    .select("body,revision")
    .eq("owner", user.id)
    .maybeSingle();
  if (err) throw err;
  const anonymous = !!user.is_anonymous;
  const cacheKey = "tripbudget.v1." + user.id;
  const {
    data: { subscription },
  } = db.auth.onAuthStateChange((event, next) => {
    if (event === "SIGNED_OUT" || (next && next.user.id !== user.id)) {
      if (!localStorage.getItem(cacheKey + ".pending")) {
        localStorage.removeItem(cacheKey);
        localStorage.removeItem(cacheKey + ".revision");
      }
      location.reload();
    }
  });
  const rev = data?.revision ?? 0;
  return {
    id: user.id,
    anonymous,
    notice,
    email: user.email,
    tourDone: user.user_metadata?.tripbudget_tour_v1 === true,
    async markTourDone() {
      if (cachedSession()?.id !== user.id) return false;
      const { data, error } = await db.auth.updateUser({
        data: { tripbudget_tour_v1: true },
      });
      return !error && data.user?.id === user.id;
    },
    profile: googleProfile(user),
    label: anonymous
      ? "Supabase • sessão anônima"
      : user.app_metadata?.provider === "google"
        ? "Supabase • Google"
        : "Supabase • E-mail",
    dispose: () => subscription.unsubscribe(),
    async changeAccount(hasTrips: boolean) {
      if (localStorage.getItem(cacheKey + ".pending"))
        throw Error("Aguarde o envio dos dados antes de mudar de conta.");
      if (anonymous) return startGoogle(db.auth, user.id, hasTrips);
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) throw Error("Não foi possível sair. Confira sua conexão.");
    },
    initial: schema.parse(data?.body ?? empty),
    revision: rev,
    async save(body: Data, expected: number) {
      const r = await db.rpc("save_budget", {
        payload: body,
        expected,
        account: user.id,
      });
      if (r.error) throw r.error;
      return Number(r.data);
    },
  };
}
