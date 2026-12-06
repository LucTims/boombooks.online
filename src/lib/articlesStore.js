import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';
import { ARTICLES as STATIC_ARTICLES, CATEGORIES } from '../data/articles';

export const CTA_PRESETS = {
    pggi: {
        id: 'pggi',
        label: 'Test PGGI (par défaut)',
        kicker: 'Passer de la lecture à l’action',
        title: 'Découvrez votre étape dans la Méthode PGGI',
        text: 'Évaluez gratuitement votre situation actuelle (Penser, Gagner, Gérer, Investir) en 2 minutes ou explorez nos guides pratiques sur la boutique officielle.',
        buttonLabel: 'Faire mon Test PGGI →',
        buttonUrl: '/methode-pggi',
        secondaryLabel: 'Voir la Boutique',
        secondaryUrl: '/boutique',
        external: false,
    },
    liberte: {
        id: 'liberte',
        label: 'Livre : En route vers la liberté financière (655 FCFA)',
        kicker: 'Guide pratique · 655 FCFA',
        title: 'En route vers la liberté financière',
        text: 'Comprenez où part votre argent chaque mois, épargnez même avec un petit revenu et posez des bases solides avant d’investir.',
        buttonLabel: 'Obtenir le livre (655 FCFA) →',
        buttonUrl: 'https://boombooks.shop/book/en-route-vers-la-liberte-financiere-boombooks',
        secondaryLabel: 'Faire le Test PGGI',
        secondaryUrl: '/methode-pggi',
        external: true,
    },
    brvm: {
        id: 'brvm',
        label: 'Livre : Le Guide complet pour investir à la BRVM (655 FCFA)',
        kicker: 'Investissement BRVM · 655 FCFA',
        title: 'Le Guide complet pour investir à la BRVM',
        text: 'Ouvrez votre compte-titres auprès d’une SGI agréée, analysez les sociétés cotées et recevez vos premiers dividendes.',
        buttonLabel: 'Obtenir le guide BRVM →',
        buttonUrl: 'https://boombooks.shop/book/guide-complet-pour-investir-a-la-brvm-boombooks',
        secondaryLabel: 'Voir la Boutique',
        secondaryUrl: '/boutique',
        external: true,
    },
    custom: {
        id: 'custom',
        label: 'Bouton personnalisé (lien boutique ou WhatsApp)',
        kicker: 'Passer à l’action',
        title: '',
        text: '',
        buttonLabel: '',
        buttonUrl: '',
        external: true,
    },
    none: {
        id: 'none',
        label: 'Aucun encart en bas d’article',
    },
};

export function formatFrenchDate(iso) {
    if (!iso) return '';
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return String(iso);
        return d.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    } catch {
        return '';
    }
}

/** Convertit le contenu texte/Markdown simple en blocs structurés pour ArticlePage. */
export function parseContentToBlocks(content) {
    const raw = String(content || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return [];

    const lines = raw.split('\n');
    const blocks = [];
    let listItems = [];

    const flushList = () => {
        if (listItems.length > 0) {
            blocks.push({ type: 'takeaways', title: '', items: [...listItems] });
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
            blocks.push({ type: 'h2', text: line.slice(3).trim() });
            continue;
        }
        if (line.startsWith('# ')) {
            flushList();
            blocks.push({ type: 'h2', text: line.slice(2).trim() });
            continue;
        }
        if (line.startsWith('> ')) {
            flushList();
            blocks.push({ type: 'quote', text: line.slice(2).trim() });
            continue;
        }
        if (/^[-*✓]\s+/.test(line)) {
            listItems.push(line.replace(/^[-*✓]\s+/, '').trim());
            continue;
        }
        flushList();
        blocks.push({ type: 'p', text: line });
    }
    flushList();
    return blocks;
}

export function normalizeDbArticle(row) {
    const catKey = CATEGORIES[row.category] ? row.category : 'batisseurs';
    const placement = ['hero', 'side', 'grid'].includes(row.home_placement)
        ? row.home_placement
        : row.is_featured
            ? 'hero'
            : 'grid';
    return {
        id: row.id,
        slug: row.slug,
        category: catKey,
        categoryLabel: CATEGORIES[catKey].name,
        title: row.title,
        excerpt: row.excerpt || '',
        content: row.content || '',
        blocks: parseContentToBlocks(row.content),
        image: row.image_url || '/images/media/secteurs-millionnaires-2027.jpg',
        imageAlt: row.image_alt || row.title,
        publishedAt: formatFrenchDate(row.published_at || row.created_at),
        publishedIso: row.published_at || row.created_at,
        readTime: row.read_time || '4 min',
        isFeatured: placement === 'hero',
        homePlacement: placement,
        status: row.status || 'published',
        ctaPreset: row.cta_preset || 'pggi',
        ctaTitle: row.cta_title || '',
        ctaText: row.cta_text || '',
        ctaButtonLabel: row.cta_button_label || '',
        ctaButtonUrl: row.cta_button_url || '',
        likesCount: Number(row.likes_count || 0),
        fromDb: true,
    };
}

function mergeArticles(dbList) {
    const seen = new Set();
    const merged = [];

    for (const item of dbList) {
        if (!seen.has(item.slug)) {
            seen.add(item.slug);
            merged.push(item);
        }
    }
    for (const item of STATIC_ARTICLES) {
        if (!seen.has(item.slug)) {
            seen.add(item.slug);
            const fallbackPlacement =
                item.featuredRank === 1
                    ? 'hero'
                    : item.featuredRank === 2 || item.featuredRank === 3
                        ? 'side'
                        : 'grid';
            merged.push({
                ...item,
                isFeatured: fallbackPlacement === 'hero',
                homePlacement: fallbackPlacement,
                ctaPreset: 'pggi',
                fromDb: false,
            });
        }
    }
    return merged;
}

const STORAGE_CACHE_KEY = 'bb_media_articles_v1';
const STORAGE_CACHE_MAX_AGE_MS = 10 * 60 * 1000; // 10 min

function readStoredArticles() {
    try {
        const raw = localStorage.getItem(STORAGE_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.items) && parsed.items.length > 0 && Date.now() - (parsed.ts || 0) < STORAGE_CACHE_MAX_AGE_MS) {
            return parsed.items;
        }
    } catch { /* ignore storage errors */ }
    return null;
}

function writeStoredArticles(items) {
    try {
        localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify({ ts: Date.now(), items }));
    } catch { /* ignore quota errors */ }
}

let cachedArticles = readStoredArticles();
// Toujours rafraîchir immédiatement depuis Supabase au chargement de la page (stale-while-revalidate),
// tout en affichant le cache instantanément à 0 ms pour ne pas ralentir l'affichage.
let cacheTimestamp = 0;
let inflightPromise = null;
const CACHE_TTL_MS = 10_000;
const listeners = new Set();

export function invalidateArticlesCache() {
    cachedArticles = null;
    cacheTimestamp = 0;
    inflightPromise = null;
    try { localStorage.removeItem(STORAGE_CACHE_KEY); } catch { /* ignore */ }
    listeners.forEach((fn) => fn());
}

export async function fetchAllPublishedArticles({ force = false } = {}) {
    const now = Date.now();
    if (!force && cachedArticles && now - cacheTimestamp < CACHE_TTL_MS) {
        return cachedArticles;
    }
    if (!force && inflightPromise) {
        return inflightPromise;
    }

    inflightPromise = (async () => {
        try {
            const { data, error } = await supabase
                .from('media_articles')
                .select('id,slug,category,title,excerpt,content,image_url,image_alt,published_at,created_at,read_time,is_featured,home_placement,status,cta_preset,cta_title,cta_text,cta_button_label,cta_button_url,likes_count')
                .eq('status', 'published')
                .order('published_at', { ascending: false })
                .limit(100);

            if (error) throw error;
            const dbArticles = (data || []).map(normalizeDbArticle);
            cachedArticles = mergeArticles(dbArticles);
            cacheTimestamp = Date.now();
            writeStoredArticles(cachedArticles);
            return cachedArticles;
        } catch (err) {
            console.warn('[articlesStore] Fallback articles statiques :', err?.message || err);
            cachedArticles = mergeArticles([]);
            cacheTimestamp = Date.now();
            return cachedArticles;
        } finally {
            inflightPromise = null;
        }
    })();

    return inflightPromise;
}

export function usePublishedArticles() {
    const [articles, setArticles] = useState(() => cachedArticles || mergeArticles([]));
    const [loading, setLoading] = useState(() => !cachedArticles);

    useEffect(() => {
        let active = true;
        const load = async (force = false) => {
            const list = await fetchAllPublishedArticles({ force });
            if (active) {
                setArticles(list);
                setLoading(false);
            }
        };
        load(false);

        const onInvalidate = () => { load(true); };
        listeners.add(onInvalidate);
        return () => {
            active = false;
            listeners.delete(onInvalidate);
        };
    }, []);

    return { articles, loading };
}

export function pickFeaturedLayout(articles) {
    if (!articles || articles.length === 0) {
        return { lead: null, secondary: [] };
    }
    const lead =
        articles.find((a) => a.homePlacement === 'hero') ||
        articles.find((a) => a.isFeatured) ||
        articles[0];

    const explicitSide = articles.filter(
        (a) => a.slug !== lead.slug && a.homePlacement === 'side'
    );
    const fillerSide = articles.filter(
        (a) => a.slug !== lead.slug && a.homePlacement !== 'side'
    );
    const secondary = [...explicitSide, ...fillerSide].slice(0, 2);

    return { lead, secondary };
}

/**
 * Construit automatiquement une suite infinie de blocs de 6 articles :
 *   - 1 Grand Titre (pile hero en priorité)
 *   - 2 articles empilés à droite (pile side en priorité, puis grid)
 *   - 3 articles en bas (pile grid en priorité, puis side)
 * Aucun doublon, aucun trou vide, même avec des centaines d'articles.
 */
export function buildEditorialBlocks(articles) {
    if (!articles || articles.length === 0) return [];

    const heroPool = articles.filter((a) => a.homePlacement === 'hero' || a.isFeatured);
    const sidePool = articles.filter((a) => a.homePlacement === 'side' && !a.isFeatured);
    const gridPool = articles.filter(
        (a) => a.homePlacement !== 'hero' && a.homePlacement !== 'side' && !a.isFeatured
    );

    const used = new Set();

    const takeFrom = (pools) => {
        for (const pool of pools) {
            while (pool.length > 0) {
                const candidate = pool.shift();
                if (!used.has(candidate.slug)) {
                    used.add(candidate.slug);
                    return candidate;
                }
            }
        }
        return null;
    };

    const blocks = [];
    while (used.size < articles.length) {
        const lead = takeFrom([heroPool, sidePool, gridPool]);
        if (!lead) break;

        const secondary = [];
        for (let i = 0; i < 2; i += 1) {
            const item = takeFrom([sidePool, gridPool, heroPool]);
            if (item) secondary.push(item);
        }

        const grid = [];
        for (let i = 0; i < 3; i += 1) {
            const item = takeFrom([gridPool, sidePool, heroPool]);
            if (item) grid.push(item);
        }

        blocks.push({ lead, secondary, grid });
    }

    return blocks;
}

export function resolveArticleCta(article) {
    const presetKey = article?.ctaPreset || 'pggi';
    if (presetKey === 'none') return null;

    if (presetKey === 'custom') {
        if (!article.ctaTitle && !article.ctaButtonUrl) return null;
        return {
            kicker: 'Passer à l’action',
            title: article.ctaTitle || 'Aller plus loin avec BoomBooks',
            text: article.ctaText || '',
            buttonLabel: article.ctaButtonLabel || 'Découvrir →',
            buttonUrl: article.ctaButtonUrl || '/boutique',
            external: /^https?:\/\//i.test(article.ctaButtonUrl || ''),
        };
    }

    const base = CTA_PRESETS[presetKey] || CTA_PRESETS.pggi;
    return {
        ...base,
        title: article?.ctaTitle || base.title,
        text: article?.ctaText || base.text,
        buttonLabel: article?.ctaButtonLabel || base.buttonLabel,
        buttonUrl: article?.ctaButtonUrl || base.buttonUrl,
    };
}
