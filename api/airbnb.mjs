// Only a public listing ID crosses the browser/server boundary.
async function read(url, type, limit, signal) {
  const r = await fetch(url, { redirect: "error", signal });
  const mime = r.headers.get("content-type")?.split(";")[0].trim();
  if (!r.ok || !mime || !type.test(mime)) {
    await r.body?.cancel();
    throw Error();
  }
  const chunks = [];
  let size = 0;
  for await (const part of r.body) {
    size += part.length;
    if (size > limit) throw Error();
    chunks.push(part);
  }
  return { mime, data: Buffer.concat(chunks) };
}
export default async function cover(req, res) {
  const id = new URL(req.url, "http://localhost").searchParams.get("id");
  if (req.method !== "GET" || !id || !/^\d{1,22}$/.test(id)) {
    res.statusCode = 400;
    return res.end();
  }
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), 6500);
  try {
    const page = await read(
      "https://www.airbnb.com/rooms/" + id,
      /^text\/html$/,
      3000000,
      c.signal,
    );
    for (const [tag] of page.data
      .toString()
      .matchAll(/<meta\s[^>]{1,4096}>/gi)) {
      if (!/\s(?:property|name)=["'](?:og:image|twitter:image)["']/i.test(tag))
        continue;
      const raw = tag.match(/\scontent=["']([^"']+)["']/i)?.[1];
      if (
        !raw ||
        !/^https:\/\/a0\.muscache\.com\/(?:im\/)?pictures\/[a-zA-Z0-9_./%-]+(?:\?|$)/.test(
          raw,
        )
      )
        continue;
      const url = new URL(raw.replaceAll("&amp;", "&"));
      if (!/^\/(?:im\/)?pictures\/[a-zA-Z0-9_./-]+$/.test(url.pathname))
        continue;
      url.search = url.pathname.startsWith("/im/") ? "?im_w=720" : "";
      const image = await read(
        url,
        /^image\/(jpeg|webp|png)$/,
        4000000,
        c.signal,
      );
      res.setHeader("Content-Type", image.mime);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "private, max-age=900");
      return res.end(image.data);
    }
  } catch {
  } finally {
    clearTimeout(timer);
    c.abort();
  }
  res.statusCode = 404;
  res.end();
}
