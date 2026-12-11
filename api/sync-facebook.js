import crypto from 'node:crypto';
import {
    applyCorsAndSecurityHeaders,
    authenticateMcpRequest,
    BASE_URL,
} from '../lib/mcp/auth.js';
import { getSupabaseAdmin } from '../lib/mcp/supabaseAdmin.js';
import { evaluateFacebookPost } from '../lib/editorial/facebookFilter.js';
import { reviseFacebookPostForWeb } from '../lib/editorial/aiReviser.js';
import { slugify } from '../src/lib/facebookPostCleaner.js';

const ADMIN_EMAIL = 'www.martau@gmail.com';
const GRAPH_API_VERSION = 'v21.0';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 Mo

const CATEGORY_LABELS = {
    batisseurs: 'Bâtisseurs',
    histoire: 'Histoire',
    livres: 'Livres',
};

function safeEqual(a, b) {
    if (!a || !b) return false;
    const ha = crypto.createHash('sha256').update(String(a).trim(), 'utf8').digest();
    const hb = crypto.createHash('sha256').update(String(b).trim(), 'utf8').digest();
    return crypto.timingSafeEqual(ha, hb);
}

/**
 * Autorise :
 * 1) Vercel Cron (`Authorization: Bearer <CRON_SECRET>`)
 * 2) Clé maître MCP (`Authorization: Bearer <BOOMBOOKS_MCP_TOKEN>` ou `X-API-Key`)
 * 3) Session administrateur Supabase (bouton "Sync Facebook" dans /admin/articles)
 */
async function authorizeSyncRequest(req) {
    const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '');
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    const bearerToken = bearerMatch?.[1]?.trim() || '';

    const cronSecret = String(process.env.CRON_SECRET || '').trim();
    if (cronSecret && bearerToken && safeEqual(bearerToken, cronSecret)) {
        return { ok: true, actor: 'vercel_cron' };
    }

    const mcpAuth = authenticateMcpRequest(req);
    if (mcpAuth.ok) {
        return { ok: true, actor: 'api_key' };
    }

    if (bearerToken) {
        try {
            const supabase = getSupabaseAdmin();
            const { data, error } = await supabase.auth.getUser(bearerToken);
            if (!error && data?.user) {
                const email = String(data.user.email || '').toLowerCase();
                if (email === ADMIN_EMAIL) return { ok: true, actor: 'admin_ui' };
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role')
                    .eq('id', data.user.id)
                    .maybeSingle();
                if (profile?.role === 'admin') return { ok: true, actor: 'admin_ui' };
            }
        } catch {
            // fallback unauthorized
        }
    }

    return { ok: false, status: 401, error: 'Accès non autorisé à la synchronisation Facebook.' };
}

async function ensureUniqueSlug(supabase, desiredSlug) {
    const base = slugify(desiredSlug) || `article-${Date.now()}`;
    let candidate = base;
    for (let attempt = 0; attempt < 10; attempt += 1) {
        const { data, error } = await supabase
            .from('media_articles')
            .select('id')
            .eq('slug', candidate)
            .limit(1);
        if (error) throw new Error(`Erreur vérification slug : ${error.message}`);
        if (!data || data.length === 0) return candidate;
        candidate = `${base}-${attempt + 2}`;
    }
    return `${base}-${Date.now().toString(36)}`;
}

/**
 * Télécharge l'image Facebook et la ré-héberge définitivement dans Supabase Storage (article-images)
 * car les URLs CDN Facebook expirent au bout de quelques jours.
 */
async function rehostFacebookImage(supabase, fbImageUrl, slugHint) {
    if (!fbImageUrl) return '';
    try {
        const parsed = new URL(fbImageUrl);
        if (parsed.protocol !== 'https:') return '';

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12_000);
        try {
            const resp = await fetch(parsed.toString(), { signal: controller.signal });
            if (!resp.ok) return '';
            const rawMime = String(resp.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
            const isPng = rawMime === 'image/png';
            const isWebp = rawMime === 'image/webp';
            const contentType = isWebp ? 'image/webp' : isPng ? 'image/png' : 'image/jpeg';
            const ext = isWebp ? 'webp' : isPng ? 'png' : 'jpg';

            const arrayBuf = await resp.arrayBuffer();
            const buffer = Buffer.from(arrayBuf);
            if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return '';

            const baseName = slugify(slugHint || 'fb-article') || 'fb-article';
            const storagePath = `fb-${baseName}-${Date.now()}.${ext}`;
            const { error: upErr } = await supabase.storage.from('article-images').upload(storagePath, buffer, {
                contentType,
                cacheControl: '31536000',
                upsert: false,
            });
            if (upErr) {
                console.error('[sync-facebook] Erreur upload image Supabase :', upErr.message);
                return '';
            }
            const { data: pub } = supabase.storage.from('article-images').getPublicUrl(storagePath);
            return pub.publicUrl || '';
        } finally {
            clearTimeout(timeout);
        }
    } catch (err) {
        console.error('[sync-facebook] Erreur téléchargement image FB :', err?.message || err);
        return '';
    }
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

async function notifyTelegramPublished(article, aiNote) {
    const botToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const rawAdmins = String(process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
    if (!botToken || !rawAdmins) return;

    const chatId = rawAdmins.split(/[,\s;]+/).map((s) => s.trim()).filter(Boolean)[0];
    if (!chatId) return;

    const publicUrl = `${BASE_URL}/article/${encodeURIComponent(article.slug)}`;
    const catLabel = CATEGORY_LABELS[article.category] || 'Bâtisseurs';
    const text = [
        '<b>[AUTO-SYNC FACEBOOK -> EN LIGNE]</b>',
        '',
        `<b>${escapeHtml(article.title)}</b>`,
        `Rubrique : <b>${escapeHtml(catLabel)}</b>`,
        `Couverture : ${article.image_url ? 'Image Facebook importée' : 'Sans image'}`,
        '',
        article.excerpt ? `<i>${escapeHtml(article.excerpt)}</i>` : '',
        aiNote ? `<code>${escapeHtml(aiNote)}</code>` : '',
        '',
        `Lien public : ${publicUrl}`,
    ].filter(Boolean).join('\n');

    const id = article.id;
    const replyMarkup = {
        inline_keyboard: [
            [
                { text: article.home_placement === 'hero' ? '✓ Grand Titre' : 'Grand Titre (Une)', callback_data: `pl:hero:${id}` },
                { text: article.home_placement === 'side' ? '✓ Col. droite' : 'Col. droite', callback_data: `pl:side:${id}` },
                { text: article.home_placement === 'grid' ? '✓ Grille' : 'Grille', callback_data: `pl:grid:${id}` },
            ],
            [
                { text: article.category === 'batisseurs' ? '✓ Bâtisseurs' : 'Bâtisseurs', callback_data: `cat:batisseurs:${id}` },
                { text: article.category === 'histoire' ? '✓ Histoire' : 'Histoire', callback_data: `cat:histoire:${id}` },
                { text: article.category === 'livres' ? '✓ Livres' : 'Livres', callback_data: `cat:livres:${id}` },
            ],
            [
                { text: 'Passer en brouillon', callback_data: `st:draft:${id}` },
                { text: 'Ouvrir l’article', url: publicUrl },
                { text: 'Supprimer', callback_data: `delask:${id}` },
            ],
        ],
    };

    try {
        await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                chat_id: chatId,
                text,
                parse_mode: 'HTML',
                reply_markup: replyMarkup,
            }),
        });
    } catch {
        // notification non bloquante
    }
}

async function fetchFacebookPagePosts(pageId, pageToken, limit = 15) {
    const fields = [
        'id',
        'message',
        'created_time',
        'permalink_url',
        'status_type',
        'attachments{media_type,type,media{image{src}},subattachments{media_type,type}}',
    ].join(',');

    const url = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(pageId)}/posts`);
    url.searchParams.set('fields', fields);
    url.searchParams.set('limit', String(limit));
    url.searchParams.set('access_token', pageToken);

    const resp = await fetch(url.toString());
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.error) {
        const msg = data?.error?.message || `HTTP ${resp.status}`;
        throw new Error(`Facebook Graph API erreur : ${msg}`);
    }
    return Array.isArray(data.data) ? data.data : [];
}

async function recordSyncDecision(supabase, row) {
    const { error } = await supabase
        .from('facebook_synced_posts')
        .upsert({ ...row, synced_at: new Date().toISOString() }, { onConflict: 'fb_post_id' });
    if (error) {
        console.error('[sync-facebook] Erreur journal facebook_synced_posts :', error.message);
    }
}

export default async function handler(req, res) {
    applyCorsAndSecurityHeaders(res);

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }
    if (req.method !== 'GET' && req.method !== 'POST') {
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    const auth = await authorizeSyncRequest(req);
    if (!auth.ok) {
        return res.status(auth.status).json({ error: auth.error });
    }

    const pageId = String(process.env.FACEBOOK_PAGE_ID || '').trim();
    const pageToken = String(process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '').trim();
    if (!pageId || !pageToken) {
        return res.status(503).json({
            error: 'facebook_not_configured',
            message:
                'Ajoutez FACEBOOK_PAGE_ID et FACEBOOK_PAGE_ACCESS_TOKEN dans Vercel (Settings > Environment Variables) pour activer la synchronisation automatique Facebook.',
        });
    }

    const dryRun = String(req.query?.dryRun || '') === '1' || String(req.query?.dryRun || '') === 'true';
    const lookbackDays = Math.min(Math.max(Number(req.query?.days || process.env.FB_SYNC_LOOKBACK_DAYS || 4), 1), 30);
    const maxPerRun = Math.min(Math.max(Number(req.query?.max || process.env.FB_SYNC_MAX_PER_RUN || 3), 1), 6);
    const defaultPlacement = ['hero', 'side', 'grid'].includes(process.env.FB_SYNC_DEFAULT_PLACEMENT)
        ? process.env.FB_SYNC_DEFAULT_PLACEMENT
        : 'grid';

    try {
        const supabase = getSupabaseAdmin();
        const rawPosts = await fetchFacebookPagePosts(pageId, pageToken, 15);

        const cutoffMs = Date.now() - lookbackDays * 24 * 60 * 60 * 1000;
        const recentPosts = rawPosts
            .filter((p) => {
                const ts = Date.parse(p.created_time || '');
                return Number.isNaN(ts) || ts >= cutoffMs;
            })
            .reverse(); // du plus ancien au plus récent pour garder l'ordre naturel sur le site

        const postIds = recentPosts.map((p) => p.id).filter(Boolean);
        let alreadySyncedSet = new Set();
        if (postIds.length > 0) {
            const { data: existingSync } = await supabase
                .from('facebook_synced_posts')
                .select('fb_post_id')
                .in('fb_post_id', postIds);
            alreadySyncedSet = new Set((existingSync || []).map((r) => r.fb_post_id));
        }

        const report = {
            ok: true,
            dry_run: dryRun,
            actor: auth.actor,
            checked: recentPosts.length,
            already_processed: 0,
            published: [],
            skipped: [],
            errors: [],
        };

        for (const post of recentPosts) {
            if (!post?.id) continue;
            if (alreadySyncedSet.has(post.id)) {
                report.already_processed += 1;
                continue;
            }

            const rawExcerpt = String(post.message || '').replace(/\s+/g, ' ').trim().slice(0, 140);
            const evaluation = evaluateFacebookPost(post);

            if (!evaluation.eligible) {
                report.skipped.push({
                    fb_post_id: post.id,
                    decision: evaluation.decision,
                    reason: evaluation.reason,
                    stats: evaluation.stats || null,
                    excerpt: rawExcerpt,
                });
                if (!dryRun) {
                    await recordSyncDecision(supabase, {
                        fb_post_id: post.id,
                        fb_created_time: post.created_time || null,
                        fb_permalink: post.permalink_url || '',
                        post_type: evaluation.postType || '',
                        decision: evaluation.decision,
                        reason: evaluation.reason,
                        article_id: null,
                        raw_excerpt: rawExcerpt,
                    });
                }
                continue;
            }

            // Éviter de republier un article déjà mis en ligne manuellement (même slug exact)
            const baseSlug = evaluation.cleaned?.slug || '';
            if (baseSlug) {
                const { data: dupArticle } = await supabase
                    .from('media_articles')
                    .select('id,slug,title')
                    .eq('slug', baseSlug)
                    .limit(1)
                    .maybeSingle();
                if (dupArticle) {
                    const reason = `Déjà publié sur le site (slug existant : ${dupArticle.slug}).`;
                    report.skipped.push({
                        fb_post_id: post.id,
                        decision: 'skipped_duplicate',
                        reason,
                        excerpt: rawExcerpt,
                    });
                    if (!dryRun) {
                        await recordSyncDecision(supabase, {
                            fb_post_id: post.id,
                            fb_created_time: post.created_time || null,
                            fb_permalink: post.permalink_url || '',
                            post_type: evaluation.postType || '',
                            decision: 'skipped_duplicate',
                            reason,
                            article_id: dupArticle.id,
                            raw_excerpt: rawExcerpt,
                        });
                    }
                    continue;
                }
            }

            if (report.published.length >= maxPerRun) {
                continue;
            }

            if (dryRun) {
                report.published.push({
                    fb_post_id: post.id,
                    would_publish: true,
                    detected_title: evaluation.cleaned.title,
                    detected_category: evaluation.cleaned.category,
                    has_image: Boolean(evaluation.imageUrl),
                    stats: evaluation.stats,
                });
                continue;
            }

            try {
                // Révision complète IA + filtre qualité éditorial web
                const revised = await reviseFacebookPostForWeb(post.message, { enforceQualityGate: true });

                if (!revised.shouldPublish) {
                    report.skipped.push({
                        fb_post_id: post.id,
                        decision: 'skipped_ai_filter',
                        reason: revised.skipReason,
                        excerpt: rawExcerpt,
                    });
                    await recordSyncDecision(supabase, {
                        fb_post_id: post.id,
                        fb_created_time: post.created_time || null,
                        fb_permalink: post.permalink_url || '',
                        post_type: evaluation.postType || '',
                        decision: 'skipped_ai_filter',
                        reason: revised.skipReason,
                        article_id: null,
                        raw_excerpt: rawExcerpt,
                    });
                    continue;
                }

                // Vérifier une seconde fois le slug final généré par l'IA
                const finalSlug = await ensureUniqueSlug(supabase, revised.slug || revised.title);
                const hostedImageUrl = await rehostFacebookImage(supabase, evaluation.imageUrl, finalSlug);

                const nowIso = new Date().toISOString();
                const payload = {
                    title: revised.title,
                    slug: finalSlug,
                    excerpt: revised.excerpt,
                    content: revised.content,
                    category: revised.category,
                    image_url: hostedImageUrl,
                    image_alt: revised.imageAlt || revised.title,
                    read_time: revised.readTime,
                    is_featured: defaultPlacement === 'hero',
                    home_placement: defaultPlacement,
                    status: 'published',
                    cta_preset: revised.ctaPreset,
                    cta_title: '',
                    cta_text: '',
                    cta_button_label: '',
                    cta_button_url: '',
                    published_at: nowIso,
                    updated_at: nowIso,
                };

                const { data: article, error: insertErr } = await supabase
                    .from('media_articles')
                    .insert(payload)
                    .select('*')
                    .single();
                if (insertErr) throw new Error(insertErr.message);

                await recordSyncDecision(supabase, {
                    fb_post_id: post.id,
                    fb_created_time: post.created_time || null,
                    fb_permalink: post.permalink_url || '',
                    post_type: evaluation.postType || '',
                    decision: 'published',
                    reason: revised.aiNote || 'Publié automatiquement.',
                    article_id: article.id,
                    raw_excerpt: rawExcerpt,
                });

                await notifyTelegramPublished(article, revised.aiNote);

                report.published.push({
                    fb_post_id: post.id,
                    article_id: article.id,
                    slug: article.slug,
                    title: article.title,
                    category: article.category,
                    has_image: Boolean(article.image_url),
                    public_url: `${BASE_URL}/article/${encodeURIComponent(article.slug)}`,
                });
            } catch (postErr) {
                const errMsg = postErr?.message || String(postErr);
                report.errors.push({ fb_post_id: post.id, error: errMsg });
                await recordSyncDecision(supabase, {
                    fb_post_id: post.id,
                    fb_created_time: post.created_time || null,
                    fb_permalink: post.permalink_url || '',
                    post_type: evaluation.postType || '',
                    decision: 'error',
                    reason: errMsg.slice(0, 240),
                    article_id: null,
                    raw_excerpt: rawExcerpt,
                });
            }
        }

        return res.status(200).json(report);
    } catch (err) {
        console.error('[api/sync-facebook] Erreur :', err?.message || err);
        return res.status(500).json({ error: err?.message || 'Erreur lors de la synchronisation Facebook.' });
    }
}
