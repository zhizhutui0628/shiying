/**
 * Shiying API — Cloudflare Worker
 * Required secret: TMDB_API_KEY (TMDB v3 API key)
 * Optional variable: ALLOWED_ORIGIN (defaults to the GitHub Pages site)
 */
const TMDB = "https://api.themoviedb.org/3";
const DEFAULT_ORIGIN = "https://zhizhutui0628.github.io";

function cors(origin, allowed) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
  if (origin === allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
    const headers = cors(origin, allowed);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405, headers);
    }
    if (origin && origin !== allowed) {
      return json({ error: "Origin not allowed" }, 403, headers);
    }
    if (!env.TMDB_API_KEY) {
      return json({ error: "TMDB_API_KEY is not configured in Worker secrets" }, 503, headers);
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "");
    const type = url.searchParams.get("type") || "multi";
    const language = url.searchParams.get("language") || "zh-CN";
    const page = Math.min(Math.max(Number(url.searchParams.get("page") || 1), 1), 500);

    let endpoint;
    const params = new URLSearchParams({ language, page: String(page) });

    if (path === "/api/search") {
      const query = (url.searchParams.get("query") || "").trim();
      if (!query) return json({ error: "Missing query parameter" }, 400, headers);
      if (!["movie", "tv", "multi"].includes(type)) {
        return json({ error: "type must be movie, tv, or multi" }, 400, headers);
      }
      endpoint = "/search/" + type;
      params.set("query", query);
      params.set("include_adult", "false");
    } else if (path === "/api/trending") {
      if (!["all", "movie", "tv"].includes(type)) {
        return json({ error: "type must be all, movie, or tv" }, 400, headers);
      }
      endpoint = "/trending/" + type + "/week";
    } else if (path === "/api/discover") {
      if (!["movie", "tv"].includes(type)) {
        return json({ error: "type must be movie or tv" }, 400, headers);
      }
      endpoint = "/discover/" + type;
      params.set("sort_by", "popularity.desc");
      params.set("include_adult", "false");
    } else if (path === "/api/providers") {
      const id = url.searchParams.get("id");
      if (!id || !/^\d+$/.test(id) || !["movie", "tv"].includes(type)) {
        return json({ error: "A valid id and type=movie|tv are required" }, 400, headers);
      }
      endpoint = "/" + type + "/" + id + "/watch/providers";
      params.delete("language");
    } else {
      return json({ error: "Not found" }, 404, headers);
    }

    const target = new URL(TMDB + endpoint);
    for (const [key, value] of params) target.searchParams.set(key, value);
    target.searchParams.set("api_key", env.TMDB_API_KEY);

    try {
      const upstream = await fetch(target.toString(), {
        headers: { "Accept": "application/json" }
      });
      const body = await upstream.json();
      return json(body, upstream.status, headers);
    } catch (error) {
      return json({ error: "TMDB request failed" }, 502, headers);
    }
  }
};
