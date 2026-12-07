/**
 * Nettoyeur automatique avancé de posts Facebook / Telegram pour BoomBooks Media.
 * - Convertit les polices Unicode grasses/italiques en vrai texte (SEO Google).
 * - Répare les mots anti-censure Facebook (r!chesse, @rgent, m!ll!arda!re, f!nance, m0nnaie...).
 * - Retire les artefacts de copie Telegram/WhatsApp, les appels "en commentaire",
 *   les CTA réseaux sociaux (abonne-toi, like, partage, inbox, lien en bio, hashtags)
 *   et les signatures Facebook répétitives.
 * - Corrige les fautes courantes de frappe/accents et retire tous les tirets cadratins.
 * - Extrait titre, slug, extrait, catégorie, CTA et directives optionnelles (#une, #histoire...).
 */

const ACRONYMS = new Set([
    'BRVM', 'BVMAC', 'UEMOA', 'CEMAC', 'FCFA', 'PGGI', 'PME', 'PMI', 'B2B', 'B2C',
    'EBOMAF', 'CGE', 'BOA', 'KMO', 'SGI', 'IB', 'IA', 'CEO', 'PDG', 'PIB', 'TVA',
    'USA', 'ONU', 'OHADA', 'BCEAO', 'BEAC', 'MTN', 'TOP', 'PDF', 'EPUB', 'MIT',
    'GNC', 'GPL', 'GNL', 'NADDC', 'SEO', 'ROI', 'ETF', 'TV', 'RDC', 'RCA', 'EAU',
]);

/** Convertit un point de code Unicode mathématique (gras, sans-serif, italique) en ASCII. */
function mapMathCodePoint(cp) {
    // Bold Serif A-Z / a-z
    if (cp >= 0x1D400 && cp <= 0x1D419) return String.fromCharCode(65 + (cp - 0x1D400));
    if (cp >= 0x1D41A && cp <= 0x1D433) return String.fromCharCode(97 + (cp - 0x1D41A));
    // Italic Serif A-Z / a-z
    if (cp >= 0x1D434 && cp <= 0x1D44D) return String.fromCharCode(65 + (cp - 0x1D434));
    if (cp >= 0x1D44E && cp <= 0x1D467) return String.fromCharCode(97 + (cp - 0x1D44E));
    // Bold Italic Serif A-Z / a-z
    if (cp >= 0x1D468 && cp <= 0x1D481) return String.fromCharCode(65 + (cp - 0x1D468));
    if (cp >= 0x1D482 && cp <= 0x1D49B) return String.fromCharCode(97 + (cp - 0x1D482));
    // Sans-Serif A-Z / a-z
    if (cp >= 0x1D5A0 && cp <= 0x1D5B9) return String.fromCharCode(65 + (cp - 0x1D5A0));
    if (cp >= 0x1D5BA && cp <= 0x1D5D3) return String.fromCharCode(97 + (cp - 0x1D5BA));
    // Sans-Serif Bold A-Z / a-z (le plus utilisé sur Facebook)
    if (cp >= 0x1D5D4 && cp <= 0x1D5ED) return String.fromCharCode(65 + (cp - 0x1D5D4));
    if (cp >= 0x1D5EE && cp <= 0x1D607) return String.fromCharCode(97 + (cp - 0x1D5EE));
    // Sans-Serif Italic A-Z / a-z
    if (cp >= 0x1D608 && cp <= 0x1D621) return String.fromCharCode(65 + (cp - 0x1D608));
    if (cp >= 0x1D622 && cp <= 0x1D63B) return String.fromCharCode(97 + (cp - 0x1D622));
    // Sans-Serif Bold Italic A-Z / a-z
    if (cp >= 0x1D63C && cp <= 0x1D655) return String.fromCharCode(65 + (cp - 0x1D63C));
    if (cp >= 0x1D656 && cp <= 0x1D66F) return String.fromCharCode(97 + (cp - 0x1D656));
    // Monospace A-Z / a-z
    if (cp >= 0x1D670 && cp <= 0x1D689) return String.fromCharCode(65 + (cp - 0x1D670));
    if (cp >= 0x1D68A && cp <= 0x1D6A3) return String.fromCharCode(97 + (cp - 0x1D68A));
    // Digits: Bold, Double-struck, Sans, Sans-Bold, Monospace
    if (cp >= 0x1D7CE && cp <= 0x1D7D7) return String.fromCharCode(48 + (cp - 0x1D7CE));
    if (cp >= 0x1D7D8 && cp <= 0x1D7E1) return String.fromCharCode(48 + (cp - 0x1D7D8));
    if (cp >= 0x1D7E2 && cp <= 0x1D7EB) return String.fromCharCode(48 + (cp - 0x1D7E2));
    if (cp >= 0x1D7EC && cp <= 0x1D7F5) return String.fromCharCode(48 + (cp - 0x1D7EC));
    if (cp >= 0x1D7F6 && cp <= 0x1D7FF) return String.fromCharCode(48 + (cp - 0x1D7F6));
    return null;
}

export function normalizeUnicodeFonts(str) {
    let out = '';
    for (const ch of String(str || '')) {
        const cp = ch.codePointAt(0);
        const mapped = mapMathCodePoint(cp);
        out += mapped !== null ? mapped : ch;
    }
    return out;
}

/** Répare la censure Facebook (@rgent, r!chesse, m!ll!arda!re, f!nance, m0nnaie...) sans casser les URL/emails. */
export function repairCensoredWords(text) {
    return text.replace(/\S+/g, (token) => {
        if (/^https?:\/\//i.test(token) || /^www\./i.test(token)) return token;
        if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(token)) return token;

        let t = token;
        // @ au début d'un mot ou après apostrophe (l'@rgent, @rgent, d'@rgent)
        t = t.replace(/(^|['’(["«])@(?=[a-zA-ZÀ-ÿ])/g, '$1a');
        // @ à l'intérieur d'un mot (p@uvre, m@rché, g@gner)
        t = t.replace(/([a-zA-ZÀ-ÿ])@([a-zA-ZÀ-ÿ])/g, '$1a$2');
        // ! à l'intérieur d'un mot (r!chesse, m!ll!arda!re, f!nance, M!LL!ONS)
        for (let k = 0; k < 4; k += 1) {
            t = t.replace(/([a-zA-ZÀ-ÿ])!([a-zA-ZÀ-ÿ])/g, (_, prev, next) => {
                const isUpper = prev === prev.toUpperCase() && prev !== prev.toLowerCase()
                    && next === next.toUpperCase() && next !== next.toLowerCase();
                return `${prev}${isUpper ? 'I' : 'i'}${next}`;
            });
        }
        // $ utilisé comme "s" dans un mot (bu$iness, inve$tir) sans casser "550 MILLIONS $"
        t = t.replace(/([a-zA-ZÀ-ÿ])\$([a-zA-ZÀ-ÿ])/g, '$1s$2');
        // 0 ou 3 utilisés comme o / e entre deux lettres (m0nnaie, p0uvre, r3ligion, pr0phète)
        t = t.replace(/([a-zA-ZÀ-ÿ])0([a-zA-ZÀ-ÿ])/g, '$1o$2');
        t = t.replace(/([a-zA-ZÀ-ÿ])3([a-zA-ZÀ-ÿ])/g, '$1e$2');
        // Astérisques d'auto-censure courants (a*gent, m*rt, p*uvre)
        t = t.replace(/\b(l['’]|d['’])?a\*gent\b/gi, '$1argent');
        t = t.replace(/\bp\*uvre(s?)\b/gi, 'pauvre$1');
        t = t.replace(/\bm\*rt(s?)\b/gi, 'mort$1');
        return t;
    });
}

const COMMON_FRENCH_FIXES = [
    [/\bbi[eé]nsur\b/gi, 'bien sûr'],
    [/\bmalgr[eé]s\b/gi, 'malgré'],
    [/\bparmis\b/gi, 'parmi'],
    [/\bbaucoup\b/gi, 'beaucoup'],
    [/\bparceque\b/gi, 'parce que'],
    [/\bquelquechose\b/gi, 'quelque chose'],
    [/\bquand meme\b/gi, 'quand même'],
    [/\bd['’]ailleur\b/gi, 'd’ailleurs'],
    [/\baujourd\s+hui\b/gi, 'aujourd’hui'],
    [/\bc['’]est\s+a\s+dire\b/gi, 'c’est-à-dire'],
    [/\bpeut\s+etre\b/gi, 'peut-être'],
    [/\ba\s+propos\b/gi, 'à propos'],
    [/\bcote\s+d['’]ivoire\b/gi, 'Côte d’Ivoire'],
    [/\betats[- ]unis\b/gi, 'États-Unis'],
    [/\bdeveloppement\b/gi, 'développement'],
    [/\beconomie(s?)\b/gi, 'économie$1'],
    [/\beconomique(s?)\b/gi, 'économique$1'],
    [/\bindependance\b/gi, 'indépendance'],
    [/\breussite(s?)\b/gi, 'réussite$1'],
    [/\breussir\b/gi, 'réussir'],
    [/\bverite(s?)\b/gi, 'vérité$1'],
    [/\brealite(s?)\b/gi, 'réalité$1'],
    [/\bsociete(s?)\b/gi, 'société$1'],
    [/\bopportunite(s?)\b/gi, 'opportunité$1'],
    [/\beducation\b/gi, 'éducation'],
    [/\bgeneration(s?)\b/gi, 'génération$1'],
    [/\bstrategie(s?)\b/gi, 'stratégie$1'],
    [/\bsysteme(s?)\b/gi, 'système$1'],
    [/\bprobleme(s?)\b/gi, 'problème$1'],
    [/\bmethode(s?)\b/gi, 'méthode$1'],
    [/\bepargne(s?)\b/gi, 'épargne$1'],
    [/\binteret(s?)\b/gi, 'intérêt$1'],
    [/\betape(s?)\b/gi, 'étape$1'],
    [/\bcreer\b/gi, 'créer'],
    [/\bdeja\b/gi, 'déjà'],
    [/\betre\b/gi, 'être'],
    [/\bapres\b/gi, 'après'],
    [/\btres\b/gi, 'très'],
    [/\bmeme(s?)\b/gi, 'même$1'],
];

function preserveInitialCase(original, replacement) {
    if (!original) return replacement;
    if (original === original.toUpperCase() && original !== original.toLowerCase()) {
        return replacement.toUpperCase();
    }
    if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
        return replacement.charAt(0).toUpperCase() + replacement.slice(1);
    }
    return replacement;
}

/** Corrige les fautes fréquentes de frappe et d'accents sans toucher aux URLs. */
export function fixCommonFrenchTypos(line) {
    if (!line) return '';
    // Protéger les URLs temporairement
    const urls = [];
    let safe = line.replace(/https?:\/\/\S+/gi, (m) => {
        urls.push(m);
        return `__URL_${urls.length - 1}__`;
    });

    for (const [regex, replacement] of COMMON_FRENCH_FIXES) {
        safe = safe.replace(regex, (match, ...args) => {
            const expanded = replacement.replace(/\$(\d+)/g, (_, n) => args[Number(n) - 1] || '');
            return preserveInitialCase(match, expanded);
        });
    }

    // Typographie française basique : pas d'espace avant virgule/point, espace après virgule si collé à une lettre
    safe = safe
        .replace(/\s+([.,])/g, '$1')
        .replace(/([,;])([a-zA-ZÀ-ÿ])/g, '$1 $2')
        .replace(/\s{2,}/g, ' ')
        .trim();

    return safe.replace(/__URL_(\d+)__/g, (_, idx) => urls[Number(idx)] || '');
}

function isMostlyUppercase(str) {
    const letters = str.replace(/[^a-zA-ZÀ-ÿ]/g, '');
    if (letters.length < 4) return false;
    const upper = letters.replace(/[^A-ZÀ-Ý]/g, '');
    return upper.length / letters.length > 0.75;
}

const PROPER_NOUNS = {
    afrique: 'Afrique',
    arabie: 'Arabie',
    saoudite: 'Saoudite',
    qatar: 'Qatar',
    boombooks: 'BoomBooks',
    burkina: 'Burkina',
    faso: 'Faso',
    cameroun: 'Cameroun',
    senegal: 'Sénégal',
    sénégal: 'Sénégal',
    benin: 'Bénin',
    bénin: 'Bénin',
    togo: 'Togo',
    mali: 'Mali',
    niger: 'Niger',
    nigeria: 'Nigeria',
    nigéria: 'Nigeria',
    gabon: 'Gabon',
    congo: 'Congo',
    guinee: 'Guinée',
    guinée: 'Guinée',
    ivoire: 'Ivoire',
    côte: 'Côte',
    abidjan: 'Abidjan',
    dakar: 'Dakar',
    douala: 'Douala',
    yaoundé: 'Yaoundé',
    ouagadougou: 'Ouagadougou',
    cotonou: 'Cotonou',
    lomé: 'Lomé',
    bamako: 'Bamako',
    abuja: 'Abuja',
    lagos: 'Lagos',
    tesla: 'Tesla',
};

/** Transforme un titre tout en MAJUSCULES en casse éditoriale propre tout en gardant les acronymes et pays. */
function smartSentenceCase(line) {
    if (!isMostlyUppercase(line)) return line;
    const lower = line.toLowerCase();
    const capitalized = lower.replace(/([a-zà-ÿ])/, (m) => m.toUpperCase());
    return capitalized.replace(/\b([a-zA-ZÀ-ÿ0-9]+)\b/g, (word) => {
        const up = word.toUpperCase();
        if (ACRONYMS.has(up)) return up;
        const prop = PROPER_NOUNS[word.toLowerCase()];
        if (prop) return prop;
        return word;
    });
}

/** Met une casse propre sur un nom propre en majuscules (ex. "1. MAHAMADOU BONKOUNGOU" -> "1. Mahamadou Bonkoungou"). */
function smartHeadingCase(line) {
    if (!isMostlyUppercase(line)) return line;
    return line.replace(/\b([a-zA-ZÀ-ÿ]+)\b/g, (word) => {
        const up = word.toUpperCase();
        if (ACRONYMS.has(up)) return up;
        const lower = word.toLowerCase();
        if (['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'sur', 'pour', 'par', 'à'].includes(lower)) {
            return lower;
        }
        return lower.charAt(0).toUpperCase() + lower.slice(1);
    });
}

/** Retire les emojis en début/fin de ligne ou de titre pour garder un rendu presse sobre. */
function stripEdgeEmojis(str) {
    return String(str || '')
        .replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+/gu, '')
        .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+$/gu, '')
        .trim();
}

/** Retire les emojis typiques de posts Facebook dans le texte (👇, 🔥, 👉, 💬, 💯...). */
function stripSocialEmojis(str) {
    return String(str || '')
        .replace(/(?:👇|👆|👉|👈|🔥|💯|💬|🚀|⚡|🎯|🙌|👏|❤️|❤|💙|💛|💚|🖤|🤍|📌|📢|🔔|📲|💎|🏆|✅|☑️|☑|❌|⭐|🌟|💰|💸|📈|📉|😱|🤯|😂|🤣|😍|🙏)+/gu, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
}

const HAS_REAL_URL = /https?:\/\/\S+/i;

const PURE_FACEBOOK_LINE_PATTERNS = [
    // Appels aux commentaires Facebook
    /\b(en\s+commentaire|dans\s+les\s+commentaires|premier\s+commentaire|en\s+com\b|en\s+commentaires)\b/i,
    /^(écris|ecris|écrivez|ecrivez|commente|commentez|mets|mettez|tape|tapez|réponds|reponds|répondez|repondez|dis[- ]?(le|moi|nous)|dites[- ]?(le|moi|nous)|laisse|laissez)\b.*\b(commentaire|oui|je veux|livre|guide|info|prêt|pret|amen|bravo)\b/i,
    // Appels lien en bio / inbox / DM / MP
    /\b(lien\s+(est\s+)?(en|dans\s+la)\s+bio|clique\s+sur\s+le\s+lien\s+en\s+(bio|commentaire)|en\s+inbox|en\s+mp\b|en\s+dm\b|message\s+privé)\b/i,
    // Appels à s'abonner / liker / partager / taguer / enregistrer
    /^(abonne[- ]?toi|abonnez[- ]?vous|suis[- ]?(nous|la\s+page|boombooks)|suivez[- ]?(nous|la\s+page)|like\s+et\s+partage|aime\s+et\s+partage|partage\s+(ce\s+post|cette\s+publication|à\s+un\s+ami|avec\s+tes\s+amis|autour\s+de\s+toi)|identifie\s+un\s+ami|tag(ue)?\s+un\s+ami|enregistre\s+(ce\s+post|cette\s+publication)|active\s+la\s+cloche)\b/i,
    /\b(partage\s+(ce\s+post|cette\s+publication)|identifie\s+un\s+ami|tag(ue)?\s+un\s+ami|abonne[- ]?toi\s+(à|pour)|like\s+si\s+tu)\b/i,
    // Signatures Facebook répétitives
    /^boombooks\s*[:|–—-]\s*(l['’]antidote|parce\s+que|le\s+média|éveil|éducation)/i,
    /^©\s*boombooks\b/i,
    // Artefacts UI Facebook
    /^(voir\s+plus|see\s+more|afficher\s+la\s+suite|j['’]aime\s*·\s*commenter|traduction\s+automatique)\.?$/i,
    // Lignes composées uniquement de hashtags (#afrique #business #boombooks)
    /^(#\S+\s*)+$/,
    // Lignes séparateurs décoratifs (___, ---, ***, ===, •••)
    /^[-_=*•·.~]{3,}$/,
];

/** Nettoie ou filtre une ligne issue d'un post Facebook. Retourne null si la ligne entière doit être supprimée. */
function cleanOrDropFacebookLine(line) {
    if (!line) return '';

    const hasUrl = HAS_REAL_URL.test(line);

    // Si une phrase contient une vraie réflexion suivie d'une relance "Dis-le en commentaire",
    // on supprime uniquement la relance Facebook si la première phrase reste utile,
    // ou on supprime toute la ligne si c'est purement une question d'engagement Facebook.
    if (!hasUrl && /\b(en\s+commentaire|dans\s+les\s+commentaires|premier\s+commentaire)\b/i.test(line)) {
        // Si toute la ligne est une question courte d'engagement ("Et toi, qu'en penses-tu ? Dis-le en commentaire"), on la supprime
        if (/^(et\s+toi|et\s+vous|quel|quelle|quels|quelles|tu\s+en\s+penses|vous\s+en\s+pensez|qu['’]en\s+penses|dis[- ]|dites[- ]|écris|ecris|commente|réponds|reponds|laisse|clique|le\s+lien|lien)/i.test(line)) {
            return null;
        }
        const stripped = line
            .replace(/[^.!?]*\b(en\s+commentaire|dans\s+les\s+commentaires|premier\s+commentaire)[^.!?]*[.!?]?/gi, '')
            .trim();
        if (stripped.length < 25) return null;
        return stripped;
    }

    // Si la ligne contient un vrai lien https:// (ex: boombooks.shop ou wa.me), on la garde en retirant juste les bouts "en commentaire"
    if (hasUrl) {
        return line
            .replace(/\s*\(?\s*le\s+lien\s+est\s+en\s+commentaire\.?\s*\)?/gi, '')
            .replace(/\s*clique\s+en\s+commentaire\.?/gi, '')
            .trim();
    }

    for (const pattern of PURE_FACEBOOK_LINE_PATTERNS) {
        if (pattern.test(line)) {
            return null;
        }
    }

    return line;
}

/**
 * Extrait les directives rapides optionnelles en début de message Telegram (#une, #droite, #histoire, #batisseurs, #brouillon)
 * et retourne le texte sans ces tags.
 */
export function extractTelegramDirectives(rawInput) {
    const directives = {
        homePlacement: null,
        category: null,
        status: null,
    };
    let text = String(rawInput || '');

    // Vérifier uniquement la première ligne ou les hashtags en début de message
    text = text.replace(/^\s*((?:#(?:une|hero|droite|side|grille|grid|histoire|batisseurs|bâtisseurs|livres|livre|brouillon|draft)\b\s*)+)/i, (_, tagBlock) => {
        const tags = tagBlock.toLowerCase().match(/#[a-zà-ÿ]+/gi) || [];
        for (const tag of tags) {
            if (tag === '#une' || tag === '#hero') directives.homePlacement = 'hero';
            else if (tag === '#droite' || tag === '#side') directives.homePlacement = 'side';
            else if (tag === '#grille' || tag === '#grid') directives.homePlacement = 'grid';
            else if (tag === '#histoire') directives.category = 'histoire';
            else if (tag === '#livres' || tag === '#livre') directives.category = 'livres';
            else if (tag === '#batisseurs' || tag === '#bâtisseurs') directives.category = 'batisseurs';
            else if (tag === '#brouillon' || tag === '#draft') directives.status = 'draft';
        }
        return '';
    });

    return { text: text.trim(), directives };
}

export function slugify(text) {
    return String(text || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 88);
}

export function estimateReadTime(text) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    const mins = Math.max(2, Math.round(words / 190));
    return `${mins} min`;
}

/**
 * Nettoie un post Facebook brut et renvoie tous les champs prêts pour le formulaire admin ou la publication.
 */
export function cleanFacebookPost(rawInput) {
    if (!rawInput || !String(rawInput).trim()) {
        return null;
    }

    const { text: withoutDirectives, directives } = extractTelegramDirectives(rawInput);

    // 1. Retirer les en-têtes de copie Telegram/WhatsApp ("You are, [01/12/2026 06:05]")
    let text = withoutDirectives.replace(/\r\n/g, '\n');
    // Si un mot est coupé en deux par un saut Telegram ("sou\nYou are, [...]\ns les yeux"), on recolle sans espace
    text = text.replace(
        /([a-zà-ÿ])\s*\n*\s*You are,\s*\[\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\]\s*\n*\s*([a-zà-ÿ])/gi,
        '$1$2'
    );
    text = text.replace(/\n*\s*You are,\s*\[\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\]\s*\n*/gi, '\n');
    text = text.replace(/^\s*\[?\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}\]?\s*[^:\n]{0,30}:\s*/gm, '');

    // 2. Normaliser les polices Unicode Facebook
    text = normalizeUnicodeFonts(text);

    // 3. Réparer les mots censurés (@rgent, r!chesse, m!ll!arda!re, f!nance, m0nnaie...)
    text = repairCensoredWords(text);

    // 4. Retirer tous les tirets cadratins (—) et demi-cadratins (–)
    text = text.replace(/\s*[—–]\s*/g, ' : ');

    // 5. Découper en lignes, filtrer les CTA Facebook et corriger la typographie
    const rawLines = text.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());

    const keptLines = [];
    for (const rawLine of rawLines) {
        if (!rawLine) {
            keptLines.push('');
            continue;
        }

        const cleanedLine = cleanOrDropFacebookLine(rawLine);
        if (cleanedLine === null) continue;
        if (!cleanedLine) continue;

        keptLines.push(cleanedLine);
    }

    // 6. Extraire le titre (première ligne non vide)
    const firstIdx = keptLines.findIndex((l) => l.length > 0);
    if (firstIdx === -1) return null;

    const rawTitle = stripEdgeEmojis(stripSocialEmojis(keptLines[firstIdx]));
    const title = fixCommonFrenchTypos(smartSentenceCase(rawTitle)).replace(/\.+$/, '').trim();

    // 7. Transformer le corps de texte en Markdown propre (sous-titres ##, listes -)
    const bodyRawLines = keptLines.slice(firstIdx + 1);
    const formattedLines = [];

    for (const line of bodyRawLines) {
        if (!line) {
            if (formattedLines.length && formattedLines[formattedLines.length - 1] !== '') {
                formattedLines.push('');
            }
            continue;
        }

        // Puces Facebook (✓, ✔, ✨, •, 👉, ▶, ▪, ▸, -, *) -> liste Markdown propre
        if (/^[✓✔✨•👉▶▪▸*-]\s+/u.test(line)) {
            const cleanItem = fixCommonFrenchTypos(
                stripEdgeEmojis(stripSocialEmojis(line.replace(/^[✓✔✨•👉▶▪▸*-]+\s+/u, '')))
            );
            if (cleanItem) formattedLines.push(`- ${cleanItem}`);
            continue;
        }

        const deEmojified = stripSocialEmojis(line);
        if (!deEmojified) continue;

        // Ligne déjà en Markdown ## ou >
        if (deEmojified.startsWith('## ') || deEmojified.startsWith('> ')) {
            const prefix = deEmojified.slice(0, 3);
            const rest = fixCommonFrenchTypos(stripEdgeEmojis(deEmojified.slice(3)));
            if (rest) formattedLines.push(`${prefix}${rest}`);
            continue;
        }

        // Ligne numérotée de type "1. MAHAMADOU BONKOUNGOU" -> sous-titre ##
        if (/^\d+\.\s+[A-ZÀ-Ý]/.test(deEmojified) && deEmojified.length < 95 && !deEmojified.includes('«')) {
            const cleanHead = fixCommonFrenchTypos(smartHeadingCase(stripEdgeEmojis(deEmojified)));
            formattedLines.push(`## ${cleanHead}`);
            continue;
        }

        // Sous-titre court tout en majuscules (ex: "LE MESSAGE FINAL" ou "POURQUOI L'AFRIQUE TARDE")
        if (isMostlyUppercase(deEmojified) && deEmojified.length >= 6 && deEmojified.length < 75 && !/[.!?]$/.test(deEmojified)) {
            formattedLines.push(`## ${fixCommonFrenchTypos(smartSentenceCase(stripEdgeEmojis(deEmojified)))}`);
            continue;
        }

        const finalLine = isMostlyUppercase(deEmojified) && deEmojified.length < 95
            ? fixCommonFrenchTypos(smartSentenceCase(deEmojified))
            : fixCommonFrenchTypos(deEmojified);

        if (finalLine) formattedLines.push(finalLine);
    }

    // Supprimer d'éventuelles lignes vides ou titres isolés à la fin
    while (formattedLines.length > 0 && (!formattedLines[formattedLines.length - 1] || formattedLines[formattedLines.length - 1].startsWith('## '))) {
        formattedLines.pop();
    }

    const content = formattedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

    // 8. Extrait automatique (premier paragraphe narratif)
    const firstParagraph = formattedLines.find(
        (l) => l && !l.startsWith('## ') && !l.startsWith('- ') && !l.startsWith('> ')
    ) || '';
    const excerpt = firstParagraph.length > 210
        ? `${firstParagraph.slice(0, 207).replace(/\s+\S*$/, '')}...`
        : firstParagraph;

    // 9. Détection intelligente de la rubrique & du CTA associé
    const lowerAll = `${title} ${content}`.toLowerCase();
    const isBookSummary = /(résumé du livre|resume du livre|dans ce livre|ce livre nous apprend|l['’]effet cumul[ée]|kybalion|48 lois du pouvoir|père riche|pere riche|réfléchissez et devenez riche|homme le plus riche de babylone|atomic habits|pouvoir des habitudes|darren hardy|robert greene|napoleon hill|robert kiyosaki)/i.test(lowerAll);
    const detectedCategory = isBookSummary
        ? 'livres'
        : /(empire|histoire|siècle|mansa moussa|rockefeller|colonial|indépendance|bva|1998|1974|religion|arabie|top\s*10\s+des\s+plus\s+grandes\s+fortunes)/i.test(lowerAll)
            ? 'histoire'
            : 'batisseurs';

    let ctaPreset = 'pggi';
    if (/libert[ée] financi[èe]re|655\s*fcfa/i.test(lowerAll)) {
        ctaPreset = 'liberte';
    } else if (/guide.*brvm|investir [àa] la brvm|compte-titres/i.test(lowerAll)) {
        ctaPreset = 'brvm';
    }

    return {
        title,
        slug: slugify(title),
        excerpt,
        content,
        category: directives.category || detectedCategory,
        homePlacement: directives.homePlacement || 'grid',
        status: directives.status || 'published',
        readTime: estimateReadTime(content),
        ctaPreset,
        directives,
    };
}
