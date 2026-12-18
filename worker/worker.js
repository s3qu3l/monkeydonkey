// monkeydonkey – proxy CORS dla Cloudflare Workers (darmowy plan: 100 000 zapytań/dzień).
// Wdrożenie: dash.cloudflare.com → Workers & Pages → Create → "Hello World" → wklej ten plik → Deploy.
// Pobiera tylko strony sklepów z listy ALLOWED, więc nie da się go użyć jako otwartego proxy.

const ALLOWED = [
  "ceneo.pl", "allegro.pl", "mediaexpert.pl", "mediamarkt.pl", "euro.com.pl", "x-kom.pl",
  "morele.net", "komputronik.pl", "neonet.pl", "sferis.pl", "abfoto.pl", "oleole.pl",
];
// Opcjonalnie: wpisz adres swojej strony GitHub Pages, np. "https://kacper.github.io"
const ALLOWED_ORIGIN = "*";
const CACHE_SECONDS = 300;

const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    const target = new URL(request.url).searchParams.get("url");
    if (!target) return new Response("monkeydonkey proxy OK. Użycie: ?url=https://...", { headers: cors });

    let t;
    try { t = new URL(target); } catch { return new Response("Zły URL", { status: 400, headers: cors }); }
    const host = t.hostname.replace(/^www\./, "");
    if (t.protocol !== "https:" || !ALLOWED.some(d => host === d || host.endsWith("." + d))) {
      return new Response("Domena niedozwolona", { status: 403, headers: cors });
    }

    const cache = caches.default;
    const cacheKey = new Request("https://md-cache/" + encodeURIComponent(t.href));
    const hit = await cache.match(cacheKey);
    if (hit) return hit;

    const upstream = await fetch(t.href, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pl-PL,pl;q=0.9,en;q=0.6",
      },
      redirect: "follow",
      cf: { cacheTtl: CACHE_SECONDS },
    });

    const body = await upstream.text();
    const res = new Response(body, {
      status: upstream.status,
      headers: { ...cors, "Content-Type": "text/html; charset=utf-8", "Cache-Control": `public, max-age=${CACHE_SECONDS}` },
    });
    if (upstream.ok) ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return res;
  },
};
