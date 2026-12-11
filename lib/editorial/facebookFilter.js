import { cleanFacebookPost } from '../../src/lib/facebookPostCleaner.js';

/**
 * Filtre éditorial strict pour l'auto-synchronisation Facebook -> BoomBooks.online.
 * Écarte automatiquement :
 * 1) Les vidéos, Reels et lives
 * 2) Les carrousels, albums multi-photos et diaporamas
 * 3) Les posts trop courts / petits textes / annonces rapides (seuil par défaut : 160 mots ou 15 lignes + 120 mots)
 */

const VIDEO_TYPE_REGEX = /(video|reel|live|watch|clip)/i;
const CAROUSEL_TYPE_REGEX = /(album|multi_share|carousel|slideshow|gallery)/i;

export function getFacebookFilterThresholds() {
    return {
        minWords: Math.max(50, Number(process.env.FB_SYNC_MIN_WORDS || 160)),
        minChars: Math.max(300, Number(process.env.FB_SYNC_MIN_CHARS || 850)),
        minLinesAlt: Math.max(8, Number(process.env.FB_SYNC_MIN_LINES || 15)),
        minWordsWithLines: Math.max(60, Number(process.env.FB_SYNC_MIN_WORDS_ALT || 120)),
    };
}

function collectAttachments(fbPost) {
    const top = Array.isArray(fbPost?.attachments?.data) ? fbPost.attachments.data : [];
    const subs = [];
    for (const att of top) {
        if (Array.isArray(att?.subattachments?.data)) {
            subs.push(...att.subattachments.data);
        }
    }
    return { top, subs };
}

/**
 * Évalue un objet post issu de la Meta Graph API.
 * Retourne :
 *  - { eligible: true, postType, imageUrl, stats, cleaned }
 *  - { eligible: false, decision, postType, reason, stats }
 */
export function evaluateFacebookPost(fbPost, customThresholds = null) {
    const thresholds = customThresholds || getFacebookFilterThresholds();
    const statusType = String(fbPost?.status_type || '').toLowerCase();
    const { top, subs } = collectAttachments(fbPost);

    // 1. FILTRE VIDÉOS & REELS
    if (VIDEO_TYPE_REGEX.test(statusType)) {
        return {
            eligible: false,
            decision: 'skipped_video',
            postType: 'video',
            reason: `Vidéo ignorée (status_type: ${statusType}).`,
        };
    }

    for (const att of [...top, ...subs]) {
        const mediaType = String(att?.media_type || '').toLowerCase();
        const type = String(att?.type || '').toLowerCase();
        if (VIDEO_TYPE_REGEX.test(mediaType) || VIDEO_TYPE_REGEX.test(type)) {
            return {
                eligible: false,
                decision: 'skipped_video',
                postType: 'video',
                reason: `Vidéo ou Reel ignoré (type: ${type || mediaType}).`,
            };
        }
    }

    // 2. FILTRE CARROUSELS & ALBUMS MULTI-PHOTOS
    if (subs.length > 1 || top.length > 1) {
        return {
            eligible: false,
            decision: 'skipped_carousel',
            postType: 'carousel',
            reason: `Post carrousel / album multi-images ignoré (${Math.max(subs.length, top.length)} médias).`,
        };
    }

    for (const att of top) {
        const mediaType = String(att?.media_type || '').toLowerCase();
        const type = String(att?.type || '').toLowerCase();
        if (CAROUSEL_TYPE_REGEX.test(mediaType) || CAROUSEL_TYPE_REGEX.test(type)) {
            return {
                eligible: false,
                decision: 'skipped_carousel',
                postType: 'carousel',
                reason: `Post carrousel / album ignoré (type: ${type || mediaType}).`,
            };
        }
    }

    // 3. EXTRACTION DE L'IMAGE UNIQUE (si présente)
    let imageUrl = '';
    let postType = 'status';
    if (top.length === 1) {
        const att = top[0];
        const mediaType = String(att?.media_type || '').toLowerCase();
        const type = String(att?.type || '').toLowerCase();
        if (mediaType === 'photo' || type === 'photo' || att?.media?.image?.src) {
            postType = 'photo';
            imageUrl = String(att?.media?.image?.src || '').trim();
        } else {
            postType = type || mediaType || 'link';
        }
    }

    // 4. FILTRE POSTS COURTS / PETITS TEXTES (mesuré APRÈS nettoyage des artefacts Facebook)
    const rawMessage = String(fbPost?.message || '').trim();
    if (!rawMessage) {
        return {
            eligible: false,
            decision: 'skipped_too_short',
            postType,
            reason: 'Post sans texte ignoré.',
            stats: { words: 0, chars: 0, lines: 0 },
        };
    }

    const cleaned = cleanFacebookPost(rawMessage);
    if (!cleaned || !cleaned.content) {
        return {
            eligible: false,
            decision: 'skipped_too_short',
            postType,
            reason: 'Texte vide après retrait des mentions Facebook.',
            stats: { words: 0, chars: 0, lines: 0 },
        };
    }

    const fullCleanText = `${cleaned.title}\n${cleaned.content}`.trim();
    const words = fullCleanText.split(/\s+/).filter(Boolean).length;
    const chars = fullCleanText.length;
    const rawNonEmptyLines = rawMessage
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean).length;

    const stats = { words, chars, lines: rawNonEmptyLines };

    const passesWordAndCharRule = words >= thresholds.minWords && chars >= thresholds.minChars;
    const passesLineAltRule = rawNonEmptyLines >= thresholds.minLinesAlt && words >= thresholds.minWordsWithLines;

    if (!passesWordAndCharRule && !passesLineAltRule) {
        return {
            eligible: false,
            decision: 'skipped_too_short',
            postType,
            reason: `Post trop court ignoré (${words} mots, ${rawNonEmptyLines} lignes ; minimum requis : ${thresholds.minWords} mots ou ${thresholds.minLinesAlt} lignes de fond).`,
            stats,
        };
    }

    return {
        eligible: true,
        postType,
        imageUrl,
        stats,
        cleaned,
    };
}
