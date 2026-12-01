/**
 * Nettoyeur automatique de posts Facebook / Telegram pour BoomBooks Media.
 * - Convertit les polices Unicode grasses/italiques en vrai texte (SEO Google).
 * - Répare les mots anti-censure Facebook (r!chesse, @rgent, m!ll!arda!re, f!nance...).
 * - Retire les artefacts de copie Telegram/WhatsApp et les mentions "en commentaire".
 * - Retire les tirets cadratins et structure le titre, les sous-titres et l'extrait.
 */

const ACRONYMS = new Set([
    'BRVM', 'BVMAC', 'UEMOA', 'CEMAC', 'FCFA', 'PGGI', 'PME', 'PMI', 'B2B', 'B2C',
    'EBOMAF', 'CGE', 'BOA', 'KMO', 'SGI', 'IB', 'IA', 'CEO', 'PDG', 'PIB', 'TVA',
    'USA', 'ONU', 'OHADA', 'BCEAO', 'BEAC', 'MTN', 'TOP', 'PDF', 'EPUB',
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

/** Répare la censure Facebook (@rgent, r!chesse, m!ll!arda!re, f!nance...) sans casser les URL/emails. */
export function repairCensoredWords(text) {
    // On découpe en tokens pour protéger les URL et adresses email
    return text.replace(/\S+/g, (token) => {
        if (/^https?:\/\//i.test(token) || /^www\./i.test(token)) return token;
        if (/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(token)) return token;

        let t = token;
        // Cas fréquents avec @ au début du mot ou après apostrophe (l'@rgent, @rgent, d'@rgent)
        t = t.replace(/(^|['’(["«])@(?=[a-zA-ZÀ-ÿ])/g, '$1a');
        // @ à l'intérieur d'un mot (p@uvre, m@rché, g@gner)
        t = t.replace(/([a-zA-ZÀ-ÿ])@([a-zA-ZÀ-ÿ])/g, '$1a$2');
        // ! à l'intérieur d'un mot (r!chesse, m!ll!arda!re, f!nance, M!LL!ONS)
        // On boucle 3 fois car un mot comme "m!ll!arda!re" contient plusieurs "!"
        for (let k = 0; k < 4; k += 1) {
            t = t.replace(/([a-zA-ZÀ-ÿ])!([a-zA-ZÀ-ÿ])/g, (_, prev, next) => {
                const isUpper = prev === prev.toUpperCase() && prev !== prev.toLowerCase()
                    && next === next.toUpperCase() && next !== next.toLowerCase();
                return `${prev}${isUpper ? 'I' : 'i'}${next}`;
            });
        }
        // Cas $ utilisé comme "s" dans un mot (ex. bu$iness) sans casser "550 MILLIONS $"
        t = t.replace(/([a-zA-ZÀ-ÿ])\$([a-zA-ZÀ-ÿ])/g, '$1s$2');
        return t;
    });
}

function isMostlyUppercase(str) {
    const letters = str.replace(/[^a-zA-ZÀ-ÿ]/g, '');
    if (letters.length < 4) return false;
    const upper = letters.replace(/[^A-ZÀ-Ý]/g, '');
    return upper.length / letters.length > 0.75;
}

const PROPER_NOUNS = {
    afrique: 'Afrique',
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
};

/** Transforme un titre tout en MAJUSCULES en casse éditoriale propre tout en gardant les acronymes et pays. */
function smartSentenceCase(line) {
    if (!isMostlyUppercase(line)) return line;
    const lower = line.toLowerCase();
    // Capitalise la première lettre alphabétique
    const capitalized = lower.replace(/([a-zà-ÿ])/, (m) => m.toUpperCase());
    // Restaure les acronymes connus (BRVM, FCFA, EBOMAF...) et noms propres africains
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

/** Retire les emojis en début/fin de titre pour garder un rendu presse sobre. */
function stripEdgeEmojis(str) {
    return str
        .replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+/gu, '')
        .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D\s]+$/gu, '')
        .trim();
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
 * Nettoie un post Facebook brut et renvoie tous les champs prêts pour le formulaire admin.
 */
export function cleanFacebookPost(rawInput) {
    if (!rawInput || !rawInput.trim()) {
        return null;
    }

    // 1. Retirer les en-têtes de copie Telegram/WhatsApp ("You are, [01/12/2026 06:05]")
    let text = rawInput.replace(/\r\n/g, '\n');
    // Si une ligne se coupe au milieu à cause d'un bloc "You are, [...]" on recolle proprement
    text = text.replace(/\n*\s*You are,\s*\[\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}\]\s*\n*/gi, ' ');
    text = text.replace(/^\s*\[?\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}\]?\s*[^:\n]{0,30}:\s*/gm, '');

    // 2. Normaliser les polices Unicode Facebook
    text = normalizeUnicodeFonts(text);

    // 3. Réparer les mots censurés (@rgent, r!chesse, m!ll!arda!re, f!nance...)
    text = repairCensoredWords(text);

    // 4. Retirer les tirets cadratins (—) et demi-cadratins (–) pour un style humain
    text = text.replace(/\s*[—–]\s*/g, ' : ');

    // 5. Découper en lignes et filtrer les phrases réservées à Facebook
    const rawLines = text.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());

    const keptLines = [];
    for (const line of rawLines) {
        if (!line) {
            keptLines.push('');
            continue;
        }

        // Supprimer les appels "en commentaire" propres à Facebook
        if (/le lien est en commentaire/i.test(line)) {
            const cleaned = line.replace(/\s*Le lien est en commentaire\.?/gi, '').trim();
            if (cleaned) keptLines.push(cleaned);
            continue;
        }
        if (/^(écris|ecris|commente|mets|tape)\s+["«']?[A-ZÀ-Ý0-9\s]+["»']?\s+en commentaire/i.test(line)) {
            continue;
        }
        if (/en commentaire si tu es prêt/i.test(line)) {
            continue;
        }
        // Signature finale répétitive "BoomBooks : Parce que..."
        if (/^boombooks\s*[:|-]\s*parce que/i.test(line)) {
            continue;
        }

        keptLines.push(line);
    }

    // 6. Extraire le titre (première ligne non vide)
    const firstIdx = keptLines.findIndex((l) => l.length > 0);
    if (firstIdx === -1) return null;

    const rawTitle = stripEdgeEmojis(keptLines[firstIdx]);
    const title = smartSentenceCase(rawTitle);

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

        // Ligne numérotée de type "1. MAHAMADOU BONKOUNGOU" -> sous-titre ##
        if (/^\d+\.\s+[A-ZÀ-Ý]/.test(line) && line.length < 95) {
            const cleanHead = smartHeadingCase(stripEdgeEmojis(line));
            formattedLines.push(`## ${cleanHead}`);
            continue;
        }

        // Puces Facebook (✓, ✔, ✨, •, 👉) -> liste Markdown propre
        if (/^[✓✔✨•👉▶▪▸]\s*/u.test(line)) {
            const cleanItem = line.replace(/^[✓✔✨•👉▶▪▸]+\s*/u, '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]+$/gu, '').trim();
            if (cleanItem) formattedLines.push(`- ${cleanItem}`);
            continue;
        }

        // Si une ligne entière est en MAJUSCULES courtes (ex: "655 FCFA. 1 DOLLAR."), casse propre
        const finalLine = isMostlyUppercase(line) && line.length < 90
            ? smartSentenceCase(line)
            : line;

        formattedLines.push(finalLine);
    }

    const content = formattedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

    // 8. Extrait automatique (premier paragraphe narratif)
    const firstParagraph = formattedLines.find(
        (l) => l && !l.startsWith('## ') && !l.startsWith('- ') && !l.startsWith('> ')
    ) || '';
    const excerpt = firstParagraph.length > 220
        ? `${firstParagraph.slice(0, 217).replace(/\s+\S*$/, '')}...`
        : firstParagraph;

    // 9. Détection intelligente de la rubrique & du CTA associé
    const lowerAll = `${title} ${content}`.toLowerCase();
    const category = /(empire|histoire|siècle|mansa moussa|rockefeller|colonial|indépendance|bva|1998|1974)/i.test(lowerAll)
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
        category,
        readTime: estimateReadTime(content),
        ctaPreset,
    };
}
