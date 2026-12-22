import type { User } from "@supabase/supabase-js";
export function googleProfile(
  user: Pick<User, "identities" | "user_metadata" | "email" | "is_anonymous">,
) {
  if (user.is_anonymous) return null;
  const google = user.identities?.find(
    (i) => i.provider === "google",
  )?.identity_data;
  const sources = [google, user.user_metadata];
  const values = (...keys: string[]) =>
    sources
      .flatMap((s) => keys.map((k) => s?.[k]))
      .filter((v): v is string => typeof v === "string" && !!v.trim())
      .map((v) => v.trim());
  const name = (
    values("full_name", "name")[0] ||
    user.email?.split("@")[0] ||
    "Minha conta"
  ).replace(/\s+/g, " ");
  const parts = name.split(" ");
  const initials = (
    Array.from(parts[0])[0] +
    (parts.length > 1 ? Array.from(parts.at(-1)!)[0] : "")
  ).toLocaleUpperCase("pt-BR");
  const photo = values("avatar_url", "picture").find((v) => {
    try {
      const u = new URL(v);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        !u.port &&
        /^lh[0-9]+\.googleusercontent\.com$/.test(u.hostname)
      );
    } catch {
      return false;
    }
  });
  return {
    name,
    first: name === "Minha conta" ? name : parts[0],
    initials,
    photo,
  };
}
