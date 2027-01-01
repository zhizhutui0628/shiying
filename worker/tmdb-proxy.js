// Shiying TMDB search proxy (Cloudflare Workers, free plan)
// Secret required: TMDB_API_KEY (v3 key) set in Worker settings, never in code.
const ALLOWED_ORIGINS = [
  "https://zhizhutui0628.github.io",
  "https://zzz-jcdg.go.altare.global",
];

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders(origin) });
    }
    const url = new URL(request.url);
    if (url.pathname !== "/search") {
      return Response.json({ error: "not found" }, { status: 404, headers: corsHeaders(origin) });
    }
    const q = (url.searchParams.get("q") || "").trim();
    if (!q) {
      return Response.json({ items: [] }, { headers: corsHeaders(origin) });
    }
    if (!env.TMDB_API_KEY) {
      return Response.json({ error: "missing TMDB_API_KEY secret" }, { status: 500, headers: corsHeaders(origin) });
    }
    const api = new URL("https://api.themoviedb.org/3/search/multi");
    api.searchParams.set("api_key", env.TMDB_API_KEY);
    api.searchParams.set("language", "zh-CN");
    api.searchParams.set("include_adult", "false");
    api.searchParams.set("query", q);
    const res = await fetch(api);
    if (!res.ok) {
      return Response.json({ error: "TMDB request failed: " + res.status }, { status: 502, headers: corsHeaders(origin) });
    }
    const data = await res.json();
    const items = (data.results || [])
      .filter((x) => x.media_type === "movie" || x.media_type === "tv")
      .map((x) => ({
        id: x.id,
        type: x.media_type,
        title: x.title || x.name || "",
        year: (x.release_date || x.first_air_date || "").slice(0, 4),
        overview: x.overview || "",
        poster: x.poster_path || "",
        rating: x.vote_average || 0,
      }));
    return Response.json(
      { items },
      { headers: { ...corsHeaders(origin), "Cache-Control": "public, max-age=300" } }
    );
  },
};
