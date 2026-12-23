// A write may have succeeded on the server even if the response was lost.
export function decideSync(
  base: string | null,
  revision: number,
  local: string,
  remote: string,
) {
  if (local === remote) return "confirmed";
  if (base !== null && base === String(revision)) return "send";
  return "conflict";
}
export function cachedOwner(session: string | null) {
  try {
    const user = JSON.parse(session ?? "null")?.user;
    if (
      typeof user?.id !== "string" ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(user.id)
    )
      return null;
    return { id: user.id, anonymous: !!user.is_anonymous };
  } catch {
    return null;
  }
}
