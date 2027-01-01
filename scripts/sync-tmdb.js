const fs = require('fs');

const key = process.env.TMDB_API_KEY;
if (!key) throw new Error('Missing TMDB_API_KEY repository secret');

async function get(path) {
  const url = new URL('https://api.themoviedb.org/3' + path);
  url.searchParams.set('api_key', key);
  url.searchParams.set('language', 'zh-CN');
  const res = await fetch(url);
  if (!res.ok) throw new Error('TMDB request failed: ' + res.status + ' ' + path);
  return res.json();
}

async function main() {
  const endpoints = [
    ['movie', '/trending/movie/week'],
    ['tv', '/trending/tv/week'],
    ['movie', '/movie/popular'],
    ['tv', '/tv/popular']
  ];
  const items = [];
  for (const [type, path] of endpoints) {
    const data = await get(path);
    for (const x of (data.results || [])) {
      items.push({
        id: x.id,
        type,
        title: x.title || x.name || '',
        year: (x.release_date || x.first_air_date || '').slice(0, 4),
        overview: x.overview || '',
        poster: x.poster_path || '',
        rating: x.vote_average || 0
      });
    }
  }
  const unique = [...new Map(items.map(x => [x.type + ':' + x.id, x])).values()];
  fs.writeFileSync('data.json', JSON.stringify({
    updated_at: new Date().toISOString(),
    attribution: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
    items: unique
  }, null, 2));
}
main().catch(err => { console.error(err); process.exit(1); });
