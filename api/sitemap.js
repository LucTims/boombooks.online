const BASE_URL = 'https://www.boombooks.online';

const STATIC_URLS = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/batisseurs', changefreq: 'daily', priority: '0.9' },
    { path: '/histoire', changefreq: 'daily', priority: '0.9' },
    { path: '/livres', changefreq: 'daily', priority: '0.9' },
    { path: '/boutique', changefreq: 'weekly', priority: '0.85' },
    { path: '/plateformes', changefreq: 'monthly', priority: '0.75' },
    { path: '/methode-pggi', changefreq: 'weekly', priority: '0.9' },
    { path: '/test-pggi', changefreq: 'weekly', priority: '0.9' },
    { path: '/faq', changefreq: 'monthly', priority: '0.6' },
    { path: '/contact', changefreq: 'monthly', priority: '0.6' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
    { path: '/cookies', changefreq: 'yearly', priority: '0.3' },
    { path: '/legal', changefreq: 'yearly', priority: '0.3' },
];

function escapeXml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

function toIsoDate(raw) {
    try {
        const d = raw ? new Date(raw) : new Date();
        if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
        return d.toISOString().slice(0, 10);
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
}

async function fetchPublishedArticleSlugs() {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) return [];

    try {
        const url = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/media_articles?status=eq.published&select=slug,updated_at,published_at&order=published_at.desc&limit=1000`;
        const resp = await fetch(url, {
            headers: {
                apikey: supabaseAnonKey,
                Authorization: `Bearer ${supabaseAnonKey}`,
                Accept: 'application/json',
            },
        });
        if (!resp.ok) return [];
        const rows = await resp.json();
        return Array.isArray(rows) ? rows : [];
    } catch {
        return [];
    }
}

export default async function handler(_req, res) {
    const today = toIsoDate();
    const articles = await fetchPublishedArticleSlugs();

    const staticEntries = STATIC_URLS.map(
        (u) => `  <url>
    <loc>${escapeXml(`${BASE_URL}${u.path === '/' ? '/' : u.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    );

    const articleEntries = articles
        .filter((a) => a.slug)
        .map(
            (a) => `  <url>
    <loc>${escapeXml(`${BASE_URL}/article/${encodeURIComponent(a.slug)}`)}</loc>
    <lastmod>${toIsoDate(a.updated_at || a.published_at)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
  </url>`
        );

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticEntries, ...articleEntries].join('\n')}
</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(xml);
}
