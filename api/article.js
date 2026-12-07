const BASE_URL = 'https://www.boombooks.online';

const CATEGORY_LABELS = {
    batisseurs: 'Bâtisseurs',
    histoire: 'Histoire',
    livres: 'Livres',
};

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeJsonLd(obj) {
    return JSON.stringify(obj).replace(/</g, '\\u003c');
}

function formatFrenchDate(iso) {
    if (!iso) return '';
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
        return '';
    }
}

/** Convertit le contenu texte/Markdown simple en HTML sémantique lisible sans JS (Google & robots IA). */
function renderArticleBodyHtml(content) {
    const raw = String(content || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return '';

    const lines = raw.split('\n');
    const out = [];
    let listItems = [];

    const flushList = () => {
        if (listItems.length > 0) {
            out.push(`<ul>${listItems.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`);
            listItems = [];
        }
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
            flushList();
            continue;
        }
        if (line.startsWith('## ')) {
            flushList();
            out.push(`<h2>${escapeHtml(line.slice(3).trim())}</h2>`);
            continue;
        }
        if (line.startsWith('# ')) {
            flushList();
            out.push(`<h2>${escapeHtml(line.slice(2).trim())}</h2>`);
            continue;
        }
        if (line.startsWith('> ')) {
            flushList();
            out.push(`<blockquote>${escapeHtml(line.slice(2).trim())}</blockquote>`);
            continue;
        }
        if (/^[-*✓]\s+/.test(line)) {
            listItems.push(line.replace(/^[-*✓]\s+/, '').trim());
            continue;
        }
        flushList();
        out.push(`<p>${escapeHtml(line)}</p>`);
    }
    flushList();
    return out.join('\n');
}

function buildFallbackArticleHtml(article, pageUrl, imageUrl, categoryLabel) {
    const dateLabel = formatFrenchDate(article.published_at || article.created_at);
    const bodyHtml = renderArticleBodyHtml(article.content);

    return `
      <main class="bbm-ssr-fallback" style="max-width:760px;margin:0 auto;padding:40px 20px;font-family:'Plus Jakarta Sans',sans-serif;color:#111111;line-height:1.7;">
        <header style="margin-bottom:24px;">
          <a href="/" style="font-family:'EB Garamond',Georgia,serif;font-size:30px;font-weight:700;color:#1877F2;text-decoration:none;">BoomBooks</a>
          <nav aria-label="Fil d'Ariane" style="margin-top:10px;font-size:13px;color:#5A5A5A;">
            <a href="/">Accueil</a> / <a href="/${escapeHtml(article.category || 'batisseurs')}">${escapeHtml(categoryLabel)}</a>
          </nav>
        </header>
        <article>
          <h1 style="font-family:'EB Garamond',Georgia,serif;font-size:38px;line-height:1.15;margin:0 0 14px;">${escapeHtml(article.title)}</h1>
          ${article.excerpt ? `<p style="font-size:17px;color:#5A5A5A;margin:0 0 16px;">${escapeHtml(article.excerpt)}</p>` : ''}
          <p style="font-size:13px;color:#767676;margin:0 0 24px;">Publié le ${escapeHtml(dateLabel)}${article.read_time ? ` · ${escapeHtml(article.read_time)}` : ''}</p>
          ${imageUrl ? `<figure style="margin:0 0 28px;"><img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(article.image_alt || article.title)}" style="max-width:100%;height:auto;" /></figure>` : ''}
          <div>${bodyHtml}</div>
        </article>
        <footer style="margin-top:36px;padding-top:16px;border-top:1px solid #E5E5E5;font-size:14px;">
          <a href="/">Accueil BoomBooks</a> · <a href="/batisseurs">Bâtisseurs</a> · <a href="/histoire">Histoire</a> · <a href="/boutique">Boutique</a> · <a href="${escapeHtml(pageUrl)}">Lien permanent</a>
        </footer>
      </main>`;
}

async function fetchSpaTemplate(req) {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'www.boombooks.online';
    const templateUrl = `${proto}://${host}/index.html`;
    const resp = await fetch(templateUrl, { headers: { Accept: 'text/html' } });
    if (!resp.ok) {
        throw new Error(`Impossible de charger index.html (${resp.status})`);
    }
    return resp.text();
}

async function fetchArticleBySlug(slug) {
    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnonKey) return null;

    const url = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/media_articles?slug=eq.${encodeURIComponent(
        slug
    )}&status=eq.published&select=*&limit=1`;

    const resp = await fetch(url, {
        headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${supabaseAnonKey}`,
            Accept: 'application/json',
        },
    });
    if (!resp.ok) return null;
    const rows = await resp.json();
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

export default async function handler(req, res) {
    const rawSlug = Array.isArray(req.query?.slug) ? req.query.slug[0] : req.query?.slug || '';
    const slug = String(rawSlug).trim();

    try {
        const [template, article] = await Promise.all([
            fetchSpaTemplate(req),
            slug ? fetchArticleBySlug(slug) : Promise.resolve(null),
        ]);

        if (!article) {
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
            return res.status(200).send(template);
        }

        const pageTitle = `${article.title} · BoomBooks`;
        const description = article.excerpt || `${article.title} sur BoomBooks Media.`;
        const pageUrl = `${BASE_URL}/article/${encodeURIComponent(article.slug)}`;
        const imageUrl = article.image_url
            ? article.image_url.startsWith('http')
                ? article.image_url
                : `${BASE_URL}${article.image_url}`
            : `${BASE_URL}/logo.jpeg`;
        const categoryLabel = CATEGORY_LABELS[article.category] || 'Bâtisseurs';
        const publishedIso = article.published_at || article.created_at || new Date().toISOString();
        const updatedIso = article.updated_at || publishedIso;

        const newsArticleLd = {
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            headline: article.title,
            description,
            image: [imageUrl],
            articleSection: categoryLabel,
            inLanguage: 'fr',
            mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
            datePublished: publishedIso,
            dateModified: updatedIso,
            author: { '@type': 'Organization', name: 'BoomBooks', url: `${BASE_URL}/` },
            publisher: {
                '@type': 'NewsMediaOrganization',
                name: 'BoomBooks',
                url: `${BASE_URL}/`,
                logo: {
                    '@type': 'ImageObject',
                    url: `${BASE_URL}/logo/android-chrome-512x512.png?v=3`,
                },
            },
        };

        let html = template;
        html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(pageTitle)}</title>`);
        html = html.replace(
            /<meta name="description" content="[^"]*"\s*\/?>/,
            `<meta name="description" content="${escapeHtml(description)}" />`
        );
        html = html.replace(
            /<link rel="canonical" href="[^"]*"\s*\/?>/,
            `<link rel="canonical" href="${escapeHtml(pageUrl)}" />`
        );
        html = html.replace(
            /<meta property="og:type"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:type" content="article" />`
        );
        html = html.replace(
            /<meta property="og:url"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`
        );
        html = html.replace(
            /<meta property="og:title"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:title" content="${escapeHtml(pageTitle)}" />`
        );
        html = html.replace(
            /<meta property="og:description"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:description" content="${escapeHtml(description)}" />`
        );
        html = html.replace(
            /<meta property="og:image"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:image" content="${escapeHtml(imageUrl)}" />`
        );
        html = html.replace(
            /<meta name="twitter:url"\s+content="[^"]*"\s*\/?>/,
            `<meta name="twitter:url" content="${escapeHtml(pageUrl)}" />`
        );
        html = html.replace(
            /<meta name="twitter:title"\s+content="[^"]*"\s*\/?>/,
            `<meta name="twitter:title" content="${escapeHtml(pageTitle)}" />`
        );
        html = html.replace(
            /<meta name="twitter:description"\s+content="[^"]*"\s*\/?>/,
            `<meta name="twitter:description" content="${escapeHtml(description)}" />`
        );
        html = html.replace(
            /<meta name="twitter:image"\s+content="[^"]*"\s*\/?>/,
            `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />`
        );

        const ldScript = `<script id="bbm-article-jsonld" type="application/ld+json">${escapeJsonLd(newsArticleLd)}</script>\n  </head>`;
        html = html.replace('</head>', ldScript);

        const semanticBody = buildFallbackArticleHtml(article, pageUrl, imageUrl, categoryLabel);
        html = html.replace(
            /<div id="root">[\s\S]*?<\/div>(?=\s*(?:<script|<\/body>))/,
            `<div id="root">${semanticBody}\n    </div>`
        );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
        return res.status(200).send(html);
    } catch (err) {
        console.error('[api/article] Erreur :', err?.message || err);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(500).send('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>BoomBooks</title></head><body><p>Erreur temporaire. <a href="/">Retour à BoomBooks</a></p></body></html>');
    }
}
