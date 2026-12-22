import type { SupabaseClient } from "@supabase/supabase-js";
const intentKey = "tripbudget.google.intent";
export const intent = () => sessionStorage.getItem(intentKey);

export async function startGoogle(
  auth: SupabaseClient["auth"],
  owner: string,
  hasTrips: boolean,
) {
  const { data, error } = await auth.getSession();
  if (
    error ||
    data.session?.user.id !== owner ||
    !data.session.user.is_anonymous
  )
    throw new Error("Recarregue a página para confirmar sua sessão.");
  const options = {
    provider: "google" as const,
    options: {
      redirectTo: location.origin + "/",
      queryParams: { prompt: "select_account" },
    },
  };
  sessionStorage.setItem(intentKey, hasTrips ? owner : "login");
  try {
    const result = hasTrips
      ? await auth.linkIdentity(options)
      : await auth.signInWithOAuth(options);
    if (result.error || !result.data.url) throw Error();
  } catch {
    sessionStorage.removeItem(intentKey);
    throw Error(
      "Não foi possível abrir o Google. Confira o provedor e a vinculação manual no Supabase.",
    );
  }
}
export function finishGoogle(
  user: {
    id: string;
    is_anonymous?: boolean;
    identities?: { provider: string }[];
  } | null,
) {
  const expected = intent();
  if (!expected) return "";
  sessionStorage.removeItem(intentKey);
  const params = new URLSearchParams(location.search);
  if (
    params.has("code") ||
    params.has("error") ||
    location.hash.includes("error=")
  )
    history.replaceState(null, "", location.pathname);
  if (
    !user ||
    user.is_anonymous ||
    !user.identities?.some((i) => i.provider === "google")
  )
    return "Google não conectado. Confira a configuração ou se o e-mail já está vinculado a outra conta.";
  if (expected !== "login" && expected !== user.id)
    return "A conta mudou. As viagens não foram transferidas. Confira a conta antes de continuar.";
  return expected === "login"
    ? "Você entrou com o Google."
    : "Google vinculado à conta desta viagem.";
}
