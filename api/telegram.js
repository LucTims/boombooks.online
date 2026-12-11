import crypto from 'node:crypto';
import {
    applyCorsAndSecurityHeaders,
    authenticateMcpRequest,
    BASE_URL,
    getMasterSecret,
    getOrigin,
    parseJsonBody,
} from '../lib/mcp/auth.js';
import { getSupabaseAdmin } from '../lib/mcp/supabaseAdmin.js';
import { reviseFacebookPostForWeb } from '../lib/editorial/aiReviser.js';
import { slugify } from '../src/lib/facebookPostCleaner.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 Mo
const PENDING_IMAGE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ALLOWED_DOC_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const PLACEMENT_LABELS = {
    hero: 'Grand Titre (Une)',
    side: 'Colonne de droite',
    grid: 'Grille de 3',
};

const CATEGORY_LABELS = {
    batisseurs: 'Bâtisseurs',
    histoire: 'Histoire',
    livres: 'Livres',
};

function getTelegramBotToken() {
    return String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
}

/**
 * Secret utilisé pour l'en-tête X-Telegram-Bot-Api-Secret-Token.
 * Telegram autorise uniquement [A-Za-z0-9_-]{1,256}.
 */
function getWebhookSecret() {
    const explicit = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
    if (explicit) return explicit;
    const master = getMasterSecret();
    if (!master) return '';
    return crypto.createHash('sha256').update(`bbm_tg_${master}`, 'utf8').digest('hex').slice(0, 48);
}

function verifyWebhookSecret(req) {
    const expected = getWebhookSecret();
    if (!expected) return false;
    const presented = String(req.headers?.['x-telegram-bot-api-secret-token'] || '').trim();
    if (!presented) return false;
    const a = crypto.createHash('sha256').update(expected, 'utf8').digest();
    const b = crypto.createHash('sha256').update(presented, 'utf8').digest();
    return crypto.timingSafeEqual(a, b);
}

function getAllowedAdminChatIds() {
    const raw = String(process.env.TELEGRAM_ADMIN_CHAT_ID || '').trim();
    if (!raw) return [];
    return raw
        .split(/[,\s;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
}

function isAuthorizedChat(chatId, fromId) {
    const allowed = getAllowedAdminChatIds();
    if (allowed.length === 0) return false;
    const cid = String(chatId || '').trim();
    const fid = String(fromId || '').trim();
    return allowed.includes(cid) || (fid && allowed.includes(fid));
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

async function tgApi(method, payload) {
    const token = getTelegramBotToken();
    if (!token) throw new Error('TELEGRAM_BOT_TOKEN manquant dans Vercel.');
    const resp = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.ok === false) {
        throw new Error(`Telegram ${method} erreur : ${data.description || resp.status}`);
    }
    return data.result;
}

async function sendMessage(chatId, htmlText, extra = {}) {
    return tgApi('sendMessage', {
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
        ...extra,
    });
}

async function editMessageText(chatId, messageId, htmlText, extra = {}) {
    try {
        return await tgApi('editMessageText', {
            chat_id: chatId,
            message_id: messageId,
            text: htmlText,
            parse_mode: 'HTML',
            disable_web_page_preview: false,
            ...extra,
        });
    } catch (err) {
        if (/message is not modified/i.test(String(err?.message || ''))) {
            return null;
        }
        throw err;
    }
}

async function editMessageReplyMarkup(chatId, messageId, replyMarkup) {
    try {
        return await tgApi('editMessageReplyMarkup', {
            chat_id: chatId,
            message_id: messageId,
            reply_markup: replyMarkup,
        });
    } catch (err) {
        if (/message is not modified/i.test(String(err?.message || ''))) {
            return null;
        }
        throw err;
    }
}

async function answerCallback(callbackQueryId, text, showAlert = false) {
    try {
        await tgApi('answerCallbackQuery', {
            callback_query_id: callbackQueryId,
            text,
            show_alert: showAlert,
        });
    } catch {
        // ignore expired callback
    }
}

async function sendTyping(chatId) {
    try {
        await tgApi('sendChatAction', { chat_id: chatId, action: 'typing' });
    } catch {
        // non-blocking
    }
}

async function getChatState(supabase, chatId) {
    const key = String(chatId);
    const { data, error } = await supabase
        .from('telegram_bot_state')
        .select('*')
        .eq('chat_id', key)
        .maybeSingle();
    if (error) {
        console.error('[api/telegram] getChatState erreur :', error.message);
    }
    if (data) return data;
    const fresh = {
        chat_id: key,
        last_update_id: 0,
        processed_update_ids: [],
        pending_image_url: '',
        pending_image_at: null,
        collecting_chunks: false,
        pending_chunks: [],
        last_article_id: null,
    };
    const { error: upErr } = await supabase.from('telegram_bot_state').upsert(fresh, { onConflict: 'chat_id' });
    if (upErr) {
        console.error('[api/telegram] upsert state erreur :', upErr.message);
    }
    return fresh;
}

async function updateChatState(supabase, chatId, patch) {
    const key = String(chatId);
    const { error } = await supabase
        .from('telegram_bot_state')
        .upsert({ chat_id: key, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'chat_id' });
    if (error) {
        console.error('[api/telegram] updateChatState erreur :', error.message);
    }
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

function isImageDocument(doc) {
    if (!doc || !doc.file_id) return false;
    const mime = String(doc.mime_type || '').toLowerCase();
    if (ALLOWED_DOC_IMAGE_MIMES.has(mime)) return true;
    const name = String(doc.file_name || '').toLowerCase();
    return /\.(jpe?g|png|webp)$/.test(name);
}

async function downloadAndUploadTelegramImage(supabase, message, nameHint = 'article') {
    let fileId = null;
    let fallbackMime = '';

    if (Array.isArray(message.photo) && message.photo.length > 0) {
        const sorted = [...message.photo].sort((a, b) => (b.file_size || 0) - (a.file_size || 0));
        const chosen = sorted.find((p) => !p.file_size || p.file_size <= MAX_IMAGE_BYTES) || sorted[sorted.length - 1];
        fileId = chosen?.file_id || null;
    } else if (isImageDocument(message.document)) {
        if (message.document.file_size && message.document.file_size > MAX_IMAGE_BYTES) {
            throw new Error('Image trop lourde (max 5 Mo). Envoyez-la en tant que Photo compressée Telegram.');
        }
        fileId = message.document.file_id;
        fallbackMime = String(message.document.mime_type || '').toLowerCase();
    }

    if (!fileId) return '';

    const fileInfo = await tgApi('getFile', { file_id: fileId });
    if (!fileInfo?.file_path) throw new Error('Chemin fichier Telegram introuvable.');

    const token = getTelegramBotToken();
    const fileUrl = `https://api.telegram.org/file/bot${token}/${fileInfo.file_path}`;
    const resp = await fetch(fileUrl);
    if (!resp.ok) throw new Error(`Téléchargement photo Telegram impossible (HTTP ${resp.status}).`);

    const arrayBuf = await resp.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length > MAX_IMAGE_BYTES) {
        throw new Error('Image trop lourde (max 5 Mo).');
    }

    const lowerPath = String(fileInfo.file_path).toLowerCase();
    const isPng = lowerPath.endsWith('.png') || fallbackMime === 'image/png';
    const isWebp = lowerPath.endsWith('.webp') || fallbackMime === 'image/webp';
    const ext = isWebp ? 'webp' : isPng ? 'png' : 'jpg';
    const contentType = isWebp ? 'image/webp' : isPng ? 'image/png' : 'image/jpeg';

    const baseName = slugify(nameHint || 'article') || 'article';
    const storagePath = `tg-${baseName}-${Date.now()}.${ext}`;

    const { error: upErr } = await supabase.storage.from('article-images').upload(storagePath, buffer, {
        contentType,
        cacheControl: '31536000',
        upsert: false,
    });
    if (upErr) throw new Error(`Erreur stockage image Supabase : ${upErr.message}`);

    const { data: pub } = supabase.storage.from('article-images').getPublicUrl(storagePath);
    return pub.publicUrl;
}

function buildArticleCardHtml(article, { aiNote = '' } = {}) {
    const publicUrl = `${BASE_URL}/article/${encodeURIComponent(article.slug)}`;
    const statusBadge = article.status === 'published' ? 'EN LIGNE' : 'BROUILLON';
    const catLabel = CATEGORY_LABELS[article.category] || 'Bâtisseurs';
    const placeLabel = PLACEMENT_LABELS[article.home_placement] || 'Grille de 3';
    const coverLabel = article.image_url ? 'Image attachée' : 'Sans image (envoyez une photo ensuite pour l’ajouter)';

    const lines = [
        `<b>[${statusBadge}] ${escapeHtml(article.title)}</b>`,
        '',
        `Rubrique : <b>${escapeHtml(catLabel)}</b>`,
        `Placement : <b>${escapeHtml(placeLabel)}</b>`,
        `Lecture : <b>${escapeHtml(article.read_time || '4 min')}</b>`,
        `Couverture : ${escapeHtml(coverLabel)}`,
    ];

    if (article.excerpt) {
        lines.push('', `<i>${escapeHtml(article.excerpt)}</i>`);
    }
    if (aiNote) {
        lines.push('', `<code>${escapeHtml(aiNote)}</code>`);
    }

    lines.push('', `Lien public : ${publicUrl}`);
    return lines.join('\n');
}

function buildArticleKeyboard(article) {
    const id = article.id;
    const nextStatus = article.status === 'published' ? 'draft' : 'published';
    const statusBtnLabel = article.status === 'published' ? 'Passer en brouillon' : 'Publier en ligne';

    return {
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
                { text: statusBtnLabel, callback_data: `st:${nextStatus}:${id}` },
                { text: 'Ouvrir l’article', url: `${BASE_URL}/article/${encodeURIComponent(article.slug)}` },
                { text: 'Supprimer', callback_data: `delask:${id}` },
            ],
        ],
    };
}

function buildHelpHtml() {
    return [
        '<b>Bot Éditorial BoomBooks Media</b>',
        '',
        'Envoyez simplement votre post Facebook ici : je corrige les fautes, je retire tous les appels Facebook ("en commentaire", CTA, hashtags), j’optimise le référencement SEO + IA et je publie directement sur <b>boombooks.online</b>.',
        '',
        '<b>Avec une image :</b>',
        '- Envoyez la photo seule, puis envoyez le texte juste après (elle sera attachée automatiquement).',
        '- Ou envoyez la photo avec le texte en légende.',
        '- Ou envoyez une photo après la publication pour l’attacher au dernier article.',
        '',
        '<b>Options rapides en début de texte :</b>',
        '<code>#une</code> (Grand Titre), <code>#droite</code> (Colonne droite), <code>#batisseurs</code>, <code>#histoire</code>, <code>#livres</code>, <code>#brouillon</code>',
        '',
        '<b>Commandes :</b>',
        '/debut : assembler un post très long sur plusieurs messages',
        '/publier : réviser et publier le post commencé avec /debut',
        '/annuler : vider la photo ou le brouillon en attente',
        '/liste : voir les 5 derniers articles du site',
        '/stats : voir les visites et clics (aujourd’hui & 7 jours)',
        '/id : afficher votre identifiant Telegram',
    ].join('\n');
}

async function publishFromRawText(supabase, chatId, state, rawText, directImageUrl = '') {
    await sendTyping(chatId);
    const workingMsg = await sendMessage(
        chatId,
        'Révision éditoriale (orthographe, suppression des traces Facebook, SEO + IA) et publication en cours...'
    );

    try {
        const revised = await reviseFacebookPostForWeb(rawText);

        // Relire l'état frais APRÈS la révision IA : si une photo a été transférée en parallèle
        // pendant les 3 à 5 secondes de traitement IA, elle sera récupérée et attachée automatiquement !
        const freshState = await getChatState(supabase, chatId);
        const pendingImgUrl = freshState.pending_image_url || state.pending_image_url || '';
        const pendingImgAt = freshState.pending_image_at || state.pending_image_at || null;

        let imageUrl = directImageUrl;
        let usedPendingImage = false;
        if (!imageUrl && pendingImgUrl && pendingImgAt) {
            const ageMs = Date.now() - new Date(pendingImgAt).getTime();
            if (ageMs >= 0 && ageMs <= PENDING_IMAGE_TTL_MS) {
                imageUrl = pendingImgUrl;
                usedPendingImage = true;
            }
        }

        const uniqueSlug = await ensureUniqueSlug(supabase, revised.slug || revised.title);
        const nowIso = new Date().toISOString();

        const payload = {
            title: revised.title,
            slug: uniqueSlug,
            excerpt: revised.excerpt,
            content: revised.content,
            category: revised.category,
            image_url: imageUrl,
            image_alt: revised.imageAlt || revised.title,
            read_time: revised.readTime,
            is_featured: revised.homePlacement === 'hero',
            home_placement: revised.homePlacement,
            status: revised.status,
            cta_preset: revised.ctaPreset,
            cta_title: '',
            cta_text: '',
            cta_button_label: '',
            cta_button_url: '',
            published_at: nowIso,
            updated_at: nowIso,
        };

        const { data: article, error } = await supabase
            .from('media_articles')
            .insert(payload)
            .select('*')
            .single();

        if (error) throw new Error(`Erreur publication Supabase : ${error.message}`);

        await updateChatState(supabase, chatId, {
            last_article_id: article.id,
            collecting_chunks: false,
            pending_chunks: [],
            ...(usedPendingImage ? { pending_image_url: '', pending_image_at: null } : {}),
        });

        await editMessageText(
            chatId,
            workingMsg.message_id,
            buildArticleCardHtml(article, { aiNote: revised.aiNote }),
            { reply_markup: buildArticleKeyboard(article) }
        );
    } catch (err) {
        await editMessageText(
            chatId,
            workingMsg.message_id,
            `<b>Erreur lors de la publication :</b>\n${escapeHtml(err?.message || String(err))}`
        );
    }
}

async function handleCallbackQuery(supabase, cb) {
    const chatId = cb.message?.chat?.id;
    const messageId = cb.message?.message_id;
    const fromId = cb.from?.id;

    if (!isAuthorizedChat(chatId, fromId)) {
        return answerCallback(cb.id, 'Accès non autorisé.', true);
    }

    const data = String(cb.data || '');

    if (data === 'attach_last') {
        const state = await getChatState(supabase, chatId);
        if (!state.pending_image_url) {
            return answerCallback(cb.id, 'Aucune image en attente.', true);
        }
        let targetId = state.last_article_id;
        if (!targetId) {
            const { data: latest } = await supabase
                .from('media_articles')
                .select('id')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();
            targetId = latest?.id || null;
        }
        if (!targetId) {
            return answerCallback(cb.id, 'Aucun article trouvé sur le site.', true);
        }
        const { data: updated, error } = await supabase
            .from('media_articles')
            .update({ image_url: state.pending_image_url, updated_at: new Date().toISOString() })
            .eq('id', targetId)
            .select('*')
            .single();
        if (error) return answerCallback(cb.id, `Erreur : ${error.message}`, true);

        await updateChatState(supabase, chatId, {
            pending_image_url: '',
            pending_image_at: null,
            last_article_id: updated.id,
        });
        await answerCallback(cb.id, 'Image attachée au dernier article !');
        await editMessageText(chatId, messageId, buildArticleCardHtml(updated), {
            reply_markup: buildArticleKeyboard(updated),
        });
        return;
    }

    const parts = data.split(':');
    const action = parts[0];

    if (action === 'pl' && parts.length === 3) {
        const [, placement, articleId] = parts;
        const { data: updated, error } = await supabase
            .from('media_articles')
            .update({
                home_placement: placement,
                is_featured: placement === 'hero',
                updated_at: new Date().toISOString(),
            })
            .eq('id', articleId)
            .select('*')
            .single();
        if (error) return answerCallback(cb.id, `Erreur : ${error.message}`, true);
        await answerCallback(cb.id, `Placement mis à jour : ${PLACEMENT_LABELS[placement] || placement}`);
        await editMessageText(chatId, messageId, buildArticleCardHtml(updated), {
            reply_markup: buildArticleKeyboard(updated),
        });
        return;
    }

    if (action === 'cat' && parts.length === 3) {
        const [, category, articleId] = parts;
        const { data: updated, error } = await supabase
            .from('media_articles')
            .update({ category, updated_at: new Date().toISOString() })
            .eq('id', articleId)
            .select('*')
            .single();
        if (error) return answerCallback(cb.id, `Erreur : ${error.message}`, true);
        await answerCallback(cb.id, `Rubrique mise à jour : ${CATEGORY_LABELS[category] || category}`);
        await editMessageText(chatId, messageId, buildArticleCardHtml(updated), {
            reply_markup: buildArticleKeyboard(updated),
        });
        return;
    }

    if (action === 'st' && parts.length === 3) {
        const [, status, articleId] = parts;
        const { data: updated, error } = await supabase
            .from('media_articles')
            .update({ status, updated_at: new Date().toISOString() })
            .eq('id', articleId)
            .select('*')
            .single();
        if (error) return answerCallback(cb.id, `Erreur : ${error.message}`, true);
        await answerCallback(cb.id, status === 'published' ? 'Article publié en ligne !' : 'Article passé en brouillon.');
        await editMessageText(chatId, messageId, buildArticleCardHtml(updated), {
            reply_markup: buildArticleKeyboard(updated),
        });
        return;
    }

    if (action === 'delask' && parts.length === 2) {
        const articleId = parts[1];
        await answerCallback(cb.id, 'Confirmez la suppression');
        await editMessageReplyMarkup(chatId, messageId, {
            inline_keyboard: [
                [
                    { text: 'Confirmer la suppression définitive', callback_data: `delok:${articleId}` },
                    { text: 'Annuler', callback_data: `delno:${articleId}` },
                ],
            ],
        });
        return;
    }

    if (action === 'delno' && parts.length === 2) {
        const articleId = parts[1];
        const { data: article } = await supabase.from('media_articles').select('*').eq('id', articleId).maybeSingle();
        await answerCallback(cb.id, 'Suppression annulée.');
        if (article) {
            await editMessageReplyMarkup(chatId, messageId, buildArticleKeyboard(article));
        }
        return;
    }

    if (action === 'delok' && parts.length === 2) {
        const articleId = parts[1];
        const { error } = await supabase.from('media_articles').delete().eq('id', articleId);
        if (error) return answerCallback(cb.id, `Erreur : ${error.message}`, true);
        await answerCallback(cb.id, 'Article supprimé définitivement.');
        await editMessageText(chatId, messageId, '<b>Article supprimé de BoomBooks.online.</b>');
        return;
    }

    await answerCallback(cb.id, 'Action inconnue.');
}

async function handleIncomingMessage(supabase, message, updateId) {
    const chatId = message.chat?.id;
    const fromId = message.from?.id;
    if (!chatId) return;

    const text = String(message.text || '').trim();
    const cmd = text.split(/\s+/)[0].replace(/@[a-z0-9_]+$/i, '').toLowerCase();
    const caption = String(message.caption || '').trim();
    const hasPhoto = (Array.isArray(message.photo) && message.photo.length > 0) || isImageDocument(message.document);

    // Commande /id autorisée si TELEGRAM_ADMIN_CHAT_ID n'est pas encore configuré ou si admin
    if (cmd === '/id') {
        const allowed = getAllowedAdminChatIds();
        if (allowed.length === 0 || isAuthorizedChat(chatId, fromId)) {
            await sendMessage(
                chatId,
                `Votre identifiant Telegram (<code>TELEGRAM_ADMIN_CHAT_ID</code>) :\n<code>${escapeHtml(String(chatId))}</code>`
            );
            return;
        }
    }

    // Protection stricte : seul le propriétaire autorisé peut interagir avec le bot
    if (!isAuthorizedChat(chatId, fromId)) {
        await sendMessage(chatId, 'Accès refusé : ce bot est privé et réservé à la rédaction BoomBooks.');
        return;
    }

    // Commandes d'aide immédiates (ne dépendent pas de Supabase)
    if (cmd === '/start' || cmd === '/aide' || cmd === '/help') {
        await sendMessage(chatId, buildHelpHtml());
        return;
    }

    // Déduplication par liste d'update_id exacts (ne supprime JAMAIS un message parallèle photo+texte arrivé dans le désordre)
    const state = await getChatState(supabase, chatId);
    if (updateId) {
        const numericId = Number(updateId);
        const seenIds = Array.isArray(state.processed_update_ids) ? state.processed_update_ids.map(Number) : [];
        if (seenIds.includes(numericId)) {
            return;
        }
        const nextSeen = [...seenIds, numericId].slice(-40);
        await updateChatState(supabase, chatId, {
            last_update_id: Math.max(Number(state.last_update_id || 0), numericId),
            processed_update_ids: nextSeen,
        });
    }

    if (cmd === '/annuler' || cmd === '/cancel') {
        await updateChatState(supabase, chatId, {
            pending_image_url: '',
            pending_image_at: null,
            collecting_chunks: false,
            pending_chunks: [],
        });
        await sendMessage(chatId, 'Photo et brouillon en attente vidés. Prêt pour votre prochain post.');
        return;
    }

    if (cmd === '/debut') {
        await updateChatState(supabase, chatId, {
            collecting_chunks: true,
            pending_chunks: [],
        });
        await sendMessage(
            chatId,
            '<b>Mode post long activé.</b>\nEnvoyez les différentes parties de votre texte Facebook (et votre photo si besoin), puis envoyez /publier pour lancer la révision IA et la mise en ligne.'
        );
        return;
    }

    if (cmd === '/publier') {
        const chunks = Array.isArray(state.pending_chunks) ? state.pending_chunks : [];
        if (chunks.length === 0) {
            await sendMessage(chatId, 'Aucun texte en attente. Envoyez d’abord /debut puis votre texte.');
            return;
        }
        const combined = chunks.join('\n\n');
        await publishFromRawText(supabase, chatId, state, combined);
        return;
    }

    if (cmd === '/stats') {
        const todayIso = new Date().toISOString().slice(0, 10);
        const d7 = new Date();
        d7.setUTCDate(d7.getUTCDate() - 6);
        const cutoff7 = d7.toISOString().slice(0, 10);

        const [{ data: daily }, { data: clicks }] = await Promise.all([
            supabase
                .from('media_daily_stats')
                .select('day,page_views,unique_visitors,article_views,total_clicks')
                .gte('day', cutoff7)
                .order('day', { ascending: false }),
            supabase
                .from('media_metric_counts')
                .select('metric_key,count')
                .eq('metric_type', 'click')
                .gte('day', cutoff7)
                .limit(500),
        ]);

        const rows = Array.isArray(daily) ? daily : [];
        const today = rows.find((r) => r.day === todayIso) || {
            page_views: 0,
            unique_visitors: 0,
            article_views: 0,
            total_clicks: 0,
        };
        const sum7 = rows.reduce(
            (a, r) => ({
                views: a.views + Number(r.page_views || 0),
                uniq: a.uniq + Number(r.unique_visitors || 0),
                art: a.art + Number(r.article_views || 0),
                clk: a.clk + Number(r.total_clicks || 0),
            }),
            { views: 0, uniq: 0, art: 0, clk: 0 }
        );

        const clickMap = new Map();
        for (const c of clicks || []) {
            clickMap.set(c.metric_key, (clickMap.get(c.metric_key) || 0) + Number(c.count || 0));
        }
        const topClicks = [...clickMap.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);

        const lines = [
            '<b>Statistiques BoomBooks.online</b>',
            '',
            '<b>Aujourd’hui :</b>',
            `- Visites : <b>${today.page_views}</b> (${today.unique_visitors} visiteurs uniques)`,
            `- Articles lus : <b>${today.article_views}</b>`,
            `- Clics : <b>${today.total_clicks}</b>`,
            '',
            '<b>7 derniers jours :</b>',
            `- Visites : <b>${sum7.views}</b> (${sum7.uniq} visiteurs uniques)`,
            `- Articles lus : <b>${sum7.art}</b>`,
            `- Clics : <b>${sum7.clk}</b>`,
        ];

        if (topClicks.length > 0) {
            lines.push('', '<b>Top clics (7 jours) :</b>');
            for (const [label, cnt] of topClicks) {
                lines.push(`- ${escapeHtml(label)} : <b>${cnt}</b>`);
            }
        }

        lines.push('', `Tableau détaillé : ${BASE_URL}/admin/stats`);
        await sendMessage(chatId, lines.join('\n'), { disable_web_page_preview: true });
        return;
    }

    if (cmd === '/liste') {
        const { data: rows, error } = await supabase
            .from('media_articles')
            .select('title,slug,status,category,home_placement')
            .order('published_at', { ascending: false })
            .limit(5);
        if (error) {
            await sendMessage(chatId, `Erreur lecture articles : ${escapeHtml(error.message)}`);
            return;
        }
        if (!rows || rows.length === 0) {
            await sendMessage(chatId, 'Aucun article sur BoomBooks pour le moment.');
            return;
        }
        const listText = rows
            .map((r, i) => {
                const tag = r.status === 'published' ? 'En ligne' : 'Brouillon';
                return `${i + 1}. <b>${escapeHtml(r.title)}</b> (${tag})\n${BASE_URL}/article/${encodeURIComponent(r.slug)}`;
            })
            .join('\n\n');
        await sendMessage(chatId, `<b>5 derniers articles BoomBooks :</b>\n\n${listText}`, {
            disable_web_page_preview: true,
        });
        return;
    }

    // Cas 1 : Message contenant une PHOTO (compressée ou fichier image PNG/JPG/WebP)
    if (hasPhoto) {
        await sendTyping(chatId);
        let uploadedUrl;
        try {
            uploadedUrl = await downloadAndUploadTelegramImage(supabase, message, caption.slice(0, 40) || 'couverture');
        } catch (err) {
            await sendMessage(chatId, `Impossible d’enregistrer l’image : ${escapeHtml(err?.message || String(err))}`);
            return;
        }

        if (caption.length >= 35 && !state.collecting_chunks && !caption.startsWith('/')) {
            await publishFromRawText(supabase, chatId, state, caption, uploadedUrl);
            return;
        }

        // Si un article sans image vient tout juste d'être publié (dans les 120 dernières secondes),
        // on lui attache automatiquement cette photo sans demander de clic supplémentaire !
        if (!state.collecting_chunks) {
            const cutoffIso = new Date(Date.now() - 120_000).toISOString();
            const { data: recentNoImg } = await supabase
                .from('media_articles')
                .select('*')
                .eq('image_url', '')
                .gte('created_at', cutoffIso)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (recentNoImg) {
                const { data: updated, error: updErr } = await supabase
                    .from('media_articles')
                    .update({ image_url: uploadedUrl, updated_at: new Date().toISOString() })
                    .eq('id', recentNoImg.id)
                    .select('*')
                    .single();
                if (!updErr && updated) {
                    await updateChatState(supabase, chatId, {
                        last_article_id: updated.id,
                        pending_image_url: '',
                        pending_image_at: null,
                    });
                    await sendMessage(
                        chatId,
                        `<b>Image de couverture attachée automatiquement !</b>\n\n${buildArticleCardHtml(updated)}`,
                        { reply_markup: buildArticleKeyboard(updated) }
                    );
                    return;
                }
            }
        }

        await updateChatState(supabase, chatId, {
            pending_image_url: uploadedUrl,
            pending_image_at: new Date().toISOString(),
        });

        await sendMessage(
            chatId,
            state.collecting_chunks
                ? '<b>Image enregistrée pour ce post.</b>\nContinuez à envoyer votre texte, puis envoyez /publier.'
                : '<b>Image de couverture enregistrée (valide 30 min).</b>\nEnvoyez maintenant votre texte Facebook pour publier l’article avec cette photo, ou cliquez ci-dessous pour l’attacher au dernier article.',
            state.collecting_chunks
                ? {}
                : {
                      reply_markup: {
                          inline_keyboard: [[{ text: 'Attacher cette image au dernier article', callback_data: 'attach_last' }]],
                      },
                  }
        );
        return;
    }

    // Cas 2 : Message TEXTE
    if (!text) {
        await sendMessage(chatId, 'Envoyez un texte Facebook ou une image de couverture. Tapez /aide pour voir les options.');
        return;
    }

    if (state.collecting_chunks) {
        const existingChunks = Array.isArray(state.pending_chunks) ? state.pending_chunks : [];
        const nextChunks = [...existingChunks, text];
        await updateChatState(supabase, chatId, { pending_chunks: nextChunks });
        await sendMessage(
            chatId,
            `Partie ${nextChunks.length} ajoutée. Envoyez la suite ou tapez /publier pour réviser et mettre en ligne.`
        );
        return;
    }

    if (text.length < 25) {
        await sendMessage(
            chatId,
            'Ce message est trop court pour faire un article. Collez votre post Facebook complet ou tapez /aide.'
        );
        return;
    }

    await publishFromRawText(supabase, chatId, state, text);
}

async function handleSetupWebhook(req, res) {
    const auth = authenticateMcpRequest(req);
    if (!auth.ok) {
        return res.status(auth.status).json({ error: auth.error });
    }
    const botToken = getTelegramBotToken();
    const webhookSecret = getWebhookSecret();
    if (!botToken) {
        return res.status(503).json({ error: 'TELEGRAM_BOT_TOKEN manquant dans Vercel.' });
    }
    if (!webhookSecret) {
        return res.status(503).json({ error: 'TELEGRAM_WEBHOOK_SECRET ou BOOMBOOKS_MCP_TOKEN manquant dans Vercel.' });
    }

    const origin = getOrigin(req);
    const webhookUrl = `${origin}/api/telegram`;

    await tgApi('setWebhook', {
        url: webhookUrl,
        secret_token: webhookSecret,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: false,
    });

    await tgApi('setMyCommands', {
        commands: [
            { command: 'aide', description: 'Mode d’emploi du bot BoomBooks' },
            { command: 'debut', description: 'Assembler un post long en plusieurs messages' },
            { command: 'publier', description: 'Réviser et publier le post commencé avec /debut' },
            { command: 'annuler', description: 'Annuler la photo ou le brouillon en attente' },
            { command: 'liste', description: 'Voir les 5 derniers articles publiés' },
            { command: 'stats', description: 'Voir les visites et clics du site' },
            { command: 'id', description: 'Afficher mon Chat ID Telegram' },
        ],
    });

    const info = await tgApi('getWebhookInfo', {});

    let supabaseDbOk = false;
    let supabaseDbError = null;
    try {
        const supabase = getSupabaseAdmin();
        const { error } = await supabase.from('media_articles').select('id').limit(1);
        if (error) supabaseDbError = error.message;
        else supabaseDbOk = true;
    } catch (err) {
        supabaseDbError = err?.message || String(err);
    }

    return res.status(200).json({
        ok: true,
        webhook_url: webhookUrl,
        admin_configured: getAllowedAdminChatIds().length > 0,
        ai_configured: Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY),
        supabase_configured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        supabase_db_ok: supabaseDbOk,
        ...(supabaseDbError ? { supabase_db_error: supabaseDbError } : {}),
        telegram_info: {
            url: info.url,
            pending_update_count: info.pending_update_count,
            last_error_message: info.last_error_message || null,
        },
    });
}

export default async function handler(req, res) {
    applyCorsAndSecurityHeaders(res);

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const action = String(Array.isArray(req.query?.action) ? req.query.action[0] : req.query?.action || '').trim();
    if (action === 'setup') {
        try {
            return await handleSetupWebhook(req, res);
        } catch (err) {
            console.error('[api/telegram] Erreur setup :', err?.message || err);
            return res.status(500).json({ error: err?.message || 'Erreur configuration webhook Telegram.' });
        }
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    // Vérification stricte de la signature secrète du webhook Telegram
    if (!verifyWebhookSecret(req)) {
        return res.status(401).json({ error: 'unauthorized_webhook' });
    }

    let update;
    try {
        update = await parseJsonBody(req);
    } catch {
        return res.status(400).json({ error: 'invalid_json' });
    }

    if (!update || typeof update !== 'object') {
        return res.status(200).json({ ok: true });
    }

    try {
        if (update.callback_query) {
            const supabase = getSupabaseAdmin();
            await handleCallbackQuery(supabase, update.callback_query);
        } else if (update.message) {
            const msg = update.message;
            const rawTxt = String(msg.text || '').trim();
            const cmd = rawTxt.split(/\s+/)[0].replace(/@[a-z0-9_]+$/i, '').toLowerCase();
            if (cmd === '/start' || cmd === '/aide' || cmd === '/help' || cmd === '/id') {
                await handleIncomingMessage(null, msg, update.update_id);
            } else {
                const supabase = getSupabaseAdmin();
                await handleIncomingMessage(supabase, msg, update.update_id);
            }
        }
    } catch (err) {
        console.error('[api/telegram] Erreur traitement update :', err?.message || err);
        const chatId = update.message?.chat?.id || update.callback_query?.message?.chat?.id;
        const fromId = update.message?.from?.id || update.callback_query?.from?.id;
        if (chatId && isAuthorizedChat(chatId, fromId)) {
            try {
                await sendMessage(
                    chatId,
                    `<b>Erreur de configuration serveur :</b>\n${escapeHtml(err?.message || String(err))}`
                );
            } catch {
                // ignore secondary error
            }
        }
    }

    // Toujours répondre 200 à Telegram pour éviter des boucles infinies de relance
    return res.status(200).json({ ok: true });
}
