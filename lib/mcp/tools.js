import { cleanFacebookPost, estimateReadTime, slugify } from '../../src/lib/facebookPostCleaner.js';
import { getSupabaseAdmin } from './supabaseAdmin.js';

const BASE_URL = 'https://www.boombooks.online';
const VALID_CATEGORIES = new Set(['batisseurs', 'histoire', 'livres']);
const VALID_PLACEMENTS = new Set(['hero', 'side', 'grid']);
const VALID_STATUSES = new Set(['published', 'draft']);
const VALID_CTA_PRESETS = new Set(['pggi', 'liberte', 'brvm', 'custom', 'none']);

const ALLOWED_IMAGE_MIMES = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
};
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 Mo (limite du bucket article-images)

export const EDITORIAL_GUIDE_MD = `# Guide Éditorial & SEO BoomBooks Media

## Mission
BoomBooks (https://www.boombooks.online) est le média business, entrepreneuriat, finances personnelles et histoire économique de référence pour l'Afrique francophone, relié à la librairie officielle BoomBooks.shop (https://boombooks.shop) et à la Méthode PGGI (Penser, Gagner, Gérer, Investir).

## Règles de rédaction obligatoires
1. Langue : français clair, direct, journalistique et accessible.
2. ZÉRO tiret cadratin (—) ni demi-cadratin (–) dans les titres, résumés ou paragraphes. Utilisez deux-points (:), virgules ou phrases courtes.
3. Structure Markdown supportée par BoomBooks :
   - Sous-titres : \`## Titre de section\`
   - Citations mises en avant : \`> Citation forte\`
   - Listes à puces : \`- Élément clé\`
   - Liens cliquables : URL directe (\`https://boombooks.shop/...\`) ou lien Markdown \`[Texte du lien](https://...)\`
4. SEO & Référencement IA :
   - Titre clair et naturel (55 à 85 caractères idéalement), sans MAJUSCULES abusives ni emojis.
   - Extrait (excerpt) de 140 à 210 caractères résumant la valeur de l'article.
   - 2 à 5 sous-titres \`##\` contenant les mots-clés principaux (pays, personnalités, BRVM, entrepreneuriat Afrique, finances personnelles).
   - Aucune mention Facebook ("le lien est en commentaire", mots censurés type @rgent ou m!ll!ons).

## Catégories disponibles (\`category\`)
- \`batisseurs\` : Portraits d'entrepreneurs, business en Afrique, stratégies financières, BRVM et citations d'action.
- \`histoire\` : Grandes figures économiques africaines, histoire de la richesse, classements, analyses socio-économiques et débats de fond.
- \`livres\` : Résumés et leçons clés de livres incontournables (ex. L'Effet cumulé, Le Kybalion, Les 48 lois du pouvoir...).

## Emplacements sur la page d'accueil (\`home_placement\`)
- \`hero\` : Grand Titre principal (grand format à gauche).
- \`side\` : Colonne de droite (2 articles empilés à côté du Grand Titre).
- \`grid\` : Grille de 3 articles en bas de chaque bloc éditorial.

## Encarts CTA en bas d'article (\`cta_preset\`)
- \`pggi\` : Diagnostic gratuit Test PGGI (par défaut).
- \`liberte\` : Livre "En route vers la liberté financière" (655 FCFA).
- \`brvm\` : "Le Guide complet pour investir à la BRVM" (655 FCFA).
- \`custom\` : Bouton personnalisé (\`cta_title\`, \`cta_text\`, \`cta_button_label\`, \`cta_button_url\`).
- \`none\` : Aucun encart CTA.
`;

export const TOOLS_LIST = [
    {
        name: 'get_editorial_guide',
        description:
            'Retourne les règles éditoriales, SEO, catégories (batisseurs, histoire), emplacements (hero, side, grid), presets CTA et statistiques actuelles du site BoomBooks.',
        inputSchema: {
            type: 'object',
            properties: {},
            additionalProperties: false,
        },
        annotations: {
            title: 'Lire le guide éditorial BoomBooks',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'list_articles',
        description:
            'Liste les articles de BoomBooks (publiés et brouillons) avec filtres optionnels par statut, catégorie, emplacement ou mot-clé.',
        inputSchema: {
            type: 'object',
            properties: {
                status: {
                    type: 'string',
                    enum: ['all', 'published', 'draft'],
                    description: 'Filtrer par statut (par défaut: all).',
                },
                category: {
                    type: 'string',
                    enum: ['batisseurs', 'histoire', 'livres'],
                    description: 'Filtrer par catégorie.',
                },
                home_placement: {
                    type: 'string',
                    enum: ['hero', 'side', 'grid'],
                    description: 'Filtrer par placement sur la page d’accueil.',
                },
                search: {
                    type: 'string',
                    description: 'Recherche dans le titre ou le slug.',
                },
                limit: {
                    type: 'integer',
                    minimum: 1,
                    maximum: 100,
                    description: 'Nombre maximum d’articles retournés (par défaut: 20).',
                },
            },
            additionalProperties: false,
        },
        annotations: {
            title: 'Lister les articles BoomBooks',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'get_article',
        description: 'Récupère le contenu complet et toutes les métadonnées d’un article par son id (UUID) ou son slug.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'UUID de l’article.' },
                slug: { type: 'string', description: 'Slug URL de l’article.' },
            },
            additionalProperties: false,
        },
        annotations: {
            title: 'Lire un article complet',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'clean_facebook_post',
        description:
            'Nettoie un post brut copié depuis Facebook, Telegram ou WhatsApp (convertit les polices Unicode, répare les mots censurés type @rgent/m!ll!ons, retire les mentions "en commentaire", propose titre, slug, extrait, catégorie et contenu Markdown propre).',
        inputSchema: {
            type: 'object',
            properties: {
                raw_text: {
                    type: 'string',
                    description: 'Texte brut du post Facebook, Telegram ou WhatsApp.',
                },
            },
            required: ['raw_text'],
            additionalProperties: false,
        },
        annotations: {
            title: 'Nettoyer un post Facebook/Telegram',
            readOnlyHint: true,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'create_article',
        description:
            'Crée et publie directement un nouvel article sur BoomBooks.online (ou l’enregistre en brouillon). Accepte soit des champs structurés (title, content, ...), soit un raw_facebook_post nettoyé automatiquement. Retourne l’URL publique immédiate.',
        inputSchema: {
            type: 'object',
            properties: {
                title: { type: 'string', description: 'Titre éditorial SEO de l’article (obligatoire sauf si raw_facebook_post est fourni).' },
                content: {
                    type: 'string',
                    description:
                        'Corps de l’article en Markdown simple (## sous-titres, > citations, - listes, URLs ou [label](url)). Obligatoire sauf si raw_facebook_post est fourni.',
                },
                raw_facebook_post: {
                    type: 'string',
                    description:
                        'Optionnel : texte brut Facebook/Telegram à nettoyer automatiquement avant création. Les champs explicites (title, content, etc.) remplacent les valeurs détectées.',
                },
                slug: { type: 'string', description: 'Slug URL personnalisé (auto-généré depuis le titre si omis).' },
                excerpt: { type: 'string', description: 'Résumé SEO de 140 à 210 caractères (auto-généré si omis).' },
                category: {
                    type: 'string',
                    enum: ['batisseurs', 'histoire', 'livres'],
                    description: 'Rubrique de l’article (par défaut: batisseurs).',
                },
                home_placement: {
                    type: 'string',
                    enum: ['hero', 'side', 'grid'],
                    description: 'Placement sur l’accueil : hero (Grand Titre), side (colonne de droite), grid (grille de 3). Par défaut: grid.',
                },
                status: {
                    type: 'string',
                    enum: ['published', 'draft'],
                    description: 'Statut de publication : published (en ligne immédiatement, par défaut) ou draft (brouillon).',
                },
                image_url: {
                    type: 'string',
                    description: 'URL publique de l’image de couverture (https://... ou chemin /images/media/...).',
                },
                image_alt: { type: 'string', description: 'Texte alternatif SEO de l’image (par défaut: titre de l’article).' },
                read_time: { type: 'string', description: 'Temps de lecture (ex. "5 min"). Auto-calculé si omis.' },
                cta_preset: {
                    type: 'string',
                    enum: ['pggi', 'liberte', 'brvm', 'custom', 'none'],
                    description: 'Encart d’appel à l’action en bas d’article (par défaut: pggi).',
                },
                cta_title: { type: 'string', description: 'Titre personnalisé du CTA (utile si cta_preset=custom).' },
                cta_text: { type: 'string', description: 'Texte descriptif personnalisé du CTA.' },
                cta_button_label: { type: 'string', description: 'Texte du bouton CTA personnalisé.' },
                cta_button_url: { type: 'string', description: 'URL du bouton CTA personnalisé (ex. lien boombooks.shop ou WhatsApp).' },
                published_at: { type: 'string', description: 'Date ISO-8601 de publication (par défaut: maintenant).' },
            },
            additionalProperties: false,
        },
        annotations: {
            title: 'Créer et publier un article',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: false,
        },
    },
    {
        name: 'update_article',
        description:
            'Met à jour un article existant (titre, contenu, extrait, catégorie, placement, image, statut, CTA) en le ciblant par id ou slug.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'UUID de l’article à modifier.' },
                slug: { type: 'string', description: 'Slug actuel de l’article à modifier (si id n’est pas fourni).' },
                new_slug: { type: 'string', description: 'Nouveau slug URL si vous souhaitez renommer l’URL.' },
                title: { type: 'string' },
                excerpt: { type: 'string' },
                content: { type: 'string' },
                category: { type: 'string', enum: ['batisseurs', 'histoire', 'livres'] },
                home_placement: { type: 'string', enum: ['hero', 'side', 'grid'] },
                status: { type: 'string', enum: ['published', 'draft'] },
                image_url: { type: 'string' },
                image_alt: { type: 'string' },
                read_time: { type: 'string' },
                cta_preset: { type: 'string', enum: ['pggi', 'liberte', 'brvm', 'custom', 'none'] },
                cta_title: { type: 'string' },
                cta_text: { type: 'string' },
                cta_button_label: { type: 'string' },
                cta_button_url: { type: 'string' },
                published_at: { type: 'string' },
            },
            additionalProperties: false,
        },
        annotations: {
            title: 'Modifier un article existant',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'set_article_status',
        description:
            'Publie immédiatement un brouillon (published) ou repasse un article publié en brouillon (draft), avec changement optionnel de placement.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'UUID de l’article.' },
                slug: { type: 'string', description: 'Slug de l’article.' },
                status: {
                    type: 'string',
                    enum: ['published', 'draft'],
                    description: 'Nouveau statut : published ou draft.',
                },
                home_placement: {
                    type: 'string',
                    enum: ['hero', 'side', 'grid'],
                    description: 'Optionnel : modifier aussi le placement accueil.',
                },
            },
            required: ['status'],
            additionalProperties: false,
        },
        annotations: {
            title: 'Publier ou dépublier un article',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
    {
        name: 'upload_article_image',
        description:
            'Téléverse une image de couverture (WebP, JPEG ou PNG, max 2 Mo) dans le stockage officiel Supabase (bucket article-images) depuis du base64 ou une URL HTTPS publique. Peut aussi l’attacher directement à un article existant.',
        inputSchema: {
            type: 'object',
            properties: {
                image_base64: {
                    type: 'string',
                    description: 'Contenu de l’image encodé en base64 (avec ou sans préfixe data:image/...;base64,).',
                },
                mime_type: {
                    type: 'string',
                    enum: ['image/webp', 'image/jpeg', 'image/png'],
                    description: 'Type MIME de l’image (requis si image_base64 sans préfixe data URL).',
                },
                source_url: {
                    type: 'string',
                    description: 'Alternative à image_base64 : URL HTTPS publique d’une image à télécharger et héberger sur BoomBooks.',
                },
                filename: {
                    type: 'string',
                    description: 'Nom de fichier souhaité (sans extension, ex. "aliko-dangote").',
                },
                article_id: {
                    type: 'string',
                    description: 'Optionnel : UUID d’un article existant auquel attacher immédiatement cette image.',
                },
                article_slug: {
                    type: 'string',
                    description: 'Optionnel : slug d’un article existant auquel attacher immédiatement cette image.',
                },
                image_alt: {
                    type: 'string',
                    description: 'Optionnel : texte alternatif SEO si l’image est attachée à un article.',
                },
            },
            additionalProperties: false,
        },
        annotations: {
            title: 'Téléverser une image d’article',
            readOnlyHint: false,
            destructiveHint: false,
            idempotentHint: false,
            openWorldHint: true,
        },
    },
    {
        name: 'delete_article',
        description:
            'Supprime définitivement un article de BoomBooks par son id ou son slug. Exige confirm: true pour éviter toute suppression accidentelle.',
        inputSchema: {
            type: 'object',
            properties: {
                id: { type: 'string', description: 'UUID de l’article à supprimer.' },
                slug: { type: 'string', description: 'Slug de l’article à supprimer.' },
                confirm: {
                    type: 'boolean',
                    description: 'Doit être true pour confirmer la suppression définitive.',
                },
            },
            required: ['confirm'],
            additionalProperties: false,
        },
        annotations: {
            title: 'Supprimer définitivement un article',
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: true,
            openWorldHint: false,
        },
    },
];

export const RESOURCES_LIST = [
    {
        uri: 'boombooks://editorial-guide',
        name: 'Guide Éditorial et SEO BoomBooks',
        description: 'Règles de rédaction, structure Markdown, catégories, emplacements accueil et CTA BoomBooks.',
        mimeType: 'text/markdown',
    },
];

export const PROMPTS_LIST = [
    {
        name: 'rediger-article-boombooks',
        description: 'Rédige et publie un article optimisé SEO & IA conforme à la ligne éditoriale BoomBooks Media.',
        arguments: [
            {
                name: 'sujet',
                description: 'Sujet, idée ou post Facebook brut à transformer en article.',
                required: true,
            },
            {
                name: 'category',
                description: 'Catégorie souhaitée : batisseurs ou histoire (optionnel).',
                required: false,
            },
            {
                name: 'home_placement',
                description: 'Placement sur l’accueil : hero, side ou grid (optionnel).',
                required: false,
            },
        ],
    },
];

export function getPromptResult(name, args = {}) {
    if (name !== 'rediger-article-boombooks') {
        throw new Error(`Prompt inconnu : ${name}`);
    }
    const sujet = String(args.sujet || '').trim();
    const category = args.category && VALID_CATEGORIES.has(args.category) ? args.category : 'batisseurs';
    const placement = args.home_placement && VALID_PLACEMENTS.has(args.home_placement) ? args.home_placement : 'grid';

    return {
        description: 'Rédaction et publication directe d’un article BoomBooks optimisé SEO et IA.',
        messages: [
            {
                role: 'user',
                content: {
                    type: 'text',
                    text: [
                        'Rédige puis publie directement un article sur BoomBooks Media à partir du sujet suivant :',
                        '',
                        sujet || '(Précise le sujet avec l’utilisateur avant de publier)',
                        '',
                        'Consignes obligatoires :',
                        `- Catégorie : ${category}`,
                        `- Emplacement accueil : ${placement}`,
                        '- N’utilise JAMAIS de tirets cadratins (—) ni demi-cadratins (–).',
                        '- Structure le texte avec des sous-titres ##, des paragraphes courts, des listes - et une citation > si pertinent.',
                        '- Rédige un titre éditorial clair, un extrait SEO (140 à 210 caractères) et un contenu à forte valeur pratique pour l’Afrique francophone.',
                        '- Utilise l’outil create_article pour mettre l’article en ligne directement et donne-moi son lien public.',
                    ].join('\n'),
                },
            },
        ],
    };
}

function stripEmDashes(text) {
    if (typeof text !== 'string') return '';
    return text.replace(/\s*[—–]\s*/g, ' : ').trim();
}

function sanitizeUrl(rawUrl, { allowRelative = false } = {}) {
    const val = String(rawUrl || '').trim();
    if (!val) return '';
    if (allowRelative && val.startsWith('/') && !val.startsWith('//')) {
        return val;
    }
    try {
        const parsed = new URL(val);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return parsed.toString();
        }
    } catch {
        // invalid URL
    }
    throw new Error(`URL invalide ou non autorisée : ${val}`);
}

function isPrivateHostname(hostname) {
    const h = String(hostname || '').toLowerCase();
    if (!h || h === 'localhost' || h === '::1' || h.endsWith('.local') || h.endsWith('.internal')) {
        return true;
    }
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
        const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
        if (a === 10 || a === 127 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
    }
    return false;
}

function formatArticleSummary(row) {
    return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        excerpt: row.excerpt,
        category: row.category,
        home_placement: row.home_placement,
        status: row.status,
        image_url: row.image_url,
        image_alt: row.image_alt,
        read_time: row.read_time,
        cta_preset: row.cta_preset,
        published_at: row.published_at,
        updated_at: row.updated_at,
        public_url: `${BASE_URL}/article/${encodeURIComponent(row.slug)}`,
        admin_url: `${BASE_URL}/admin/articles`,
    };
}

async function resolveTargetArticle(supabase, { id, slug }) {
    const cleanId = String(id || '').trim();
    const cleanSlug = String(slug || '').trim();
    if (!cleanId && !cleanSlug) {
        throw new Error('Fournissez au moins "id" ou "slug" pour cibler un article.');
    }

    let query = supabase.from('media_articles').select('*').limit(1);
    query = cleanId ? query.eq('id', cleanId) : query.eq('slug', cleanSlug);

    const { data, error } = await query;
    if (error) throw new Error(`Erreur Supabase : ${error.message}`);
    if (!data || data.length === 0) {
        throw new Error(`Article introuvable (${cleanId ? `id=${cleanId}` : `slug=${cleanSlug}`}).`);
    }
    return data[0];
}

async function ensureUniqueSlug(supabase, desiredSlug, excludeId = null) {
    const base = slugify(desiredSlug) || `article-${Date.now()}`;
    let candidate = base;
    for (let attempt = 0; attempt < 10; attempt += 1) {
        let q = supabase.from('media_articles').select('id').eq('slug', candidate).limit(1);
        if (excludeId) q = q.neq('id', excludeId);
        const { data, error } = await q;
        if (error) throw new Error(`Erreur vérification slug : ${error.message}`);
        if (!data || data.length === 0) return candidate;
        candidate = `${base}-${attempt + 2}`;
    }
    return `${base}-${Date.now().toString(36)}`;
}

async function handleGetEditorialGuide() {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.from('media_articles').select('status, category');
    const stats = { total: 0, published: 0, draft: 0, batisseurs: 0, histoire: 0, livres: 0 };
    if (!error && Array.isArray(data)) {
        stats.total = data.length;
        for (const row of data) {
            if (row.status === 'published') stats.published += 1;
            else stats.draft += 1;
            if (row.category === 'histoire') stats.histoire += 1;
            else if (row.category === 'livres') stats.livres += 1;
            else stats.batisseurs += 1;
        }
    }
    return {
        text: `${EDITORIAL_GUIDE_MD}\n## État actuel du site\n- Total articles : ${stats.total}\n- Publiés : ${stats.published}\n- Brouillons : ${stats.draft}\n- Catégorie Bâtisseurs : ${stats.batisseurs}\n- Catégorie Histoire : ${stats.histoire}\n- Catégorie Livres : ${stats.livres}\n`,
        structured: { stats, categories: ['batisseurs', 'histoire', 'livres'], placements: ['hero', 'side', 'grid'], cta_presets: ['pggi', 'liberte', 'brvm', 'custom', 'none'] },
    };
}

async function handleListArticles(args = {}) {
    const supabase = getSupabaseAdmin();
    const limit = Math.min(Math.max(Number(args.limit) || 20, 1), 100);

    let query = supabase
        .from('media_articles')
        .select('id,slug,title,excerpt,category,home_placement,status,image_url,image_alt,read_time,cta_preset,published_at,updated_at')
        .order('published_at', { ascending: false })
        .limit(limit);

    if (args.status && args.status !== 'all') {
        if (!VALID_STATUSES.has(args.status)) throw new Error('Statut invalide (published ou draft).');
        query = query.eq('status', args.status);
    }
    if (args.category) {
        if (!VALID_CATEGORIES.has(args.category)) throw new Error('Catégorie invalide (batisseurs, histoire ou livres).');
        query = query.eq('category', args.category);
    }
    if (args.home_placement) {
        if (!VALID_PLACEMENTS.has(args.home_placement)) throw new Error('Placement invalide (hero, side ou grid).');
        query = query.eq('home_placement', args.home_placement);
    }
    if (args.search && String(args.search).trim()) {
        const term = String(args.search).trim().replace(/[%_,]/g, '');
        query = query.or(`title.ilike.%${term}%,slug.ilike.%${term}%`);
    }

    const { data, error } = await query;
    if (error) throw new Error(`Erreur lors de la liste des articles : ${error.message}`);

    const articles = (data || []).map(formatArticleSummary);
    return {
        text: JSON.stringify({ count: articles.length, articles }, null, 2),
        structured: { count: articles.length, articles },
    };
}

async function handleGetArticle(args = {}) {
    const supabase = getSupabaseAdmin();
    const row = await resolveTargetArticle(supabase, args);
    const full = {
        ...formatArticleSummary(row),
        content: row.content || '',
        cta_title: row.cta_title || '',
        cta_text: row.cta_text || '',
        cta_button_label: row.cta_button_label || '',
        cta_button_url: row.cta_button_url || '',
        created_at: row.created_at,
    };
    return {
        text: JSON.stringify(full, null, 2),
        structured: full,
    };
}

async function handleCleanFacebookPost(args = {}) {
    const rawText = String(args.raw_text || '');
    if (!rawText.trim()) throw new Error('Le champ raw_text est obligatoire.');
    const cleaned = cleanFacebookPost(rawText);
    if (!cleaned) throw new Error('Impossible d’extraire un article depuis ce texte.');
    return {
        text: JSON.stringify(cleaned, null, 2),
        structured: cleaned,
    };
}

async function handleCreateArticle(args = {}) {
    const supabase = getSupabaseAdmin();

    const cleanedFb = args.raw_facebook_post ? cleanFacebookPost(String(args.raw_facebook_post)) : null;

    const title = stripEmDashes(args.title || cleanedFb?.title || '');
    const content = stripEmDashes(args.content || cleanedFb?.content || '');
    if (!title || !content) {
        throw new Error('Le titre et le contenu sont obligatoires (ou fournissez raw_facebook_post).');
    }

    const category = VALID_CATEGORIES.has(args.category)
        ? args.category
        : VALID_CATEGORIES.has(cleanedFb?.category)
            ? cleanedFb.category
            : 'batisseurs';

    const homePlacement = VALID_PLACEMENTS.has(args.home_placement) ? args.home_placement : 'grid';
    const status = VALID_STATUSES.has(args.status) ? args.status : 'published';
    const ctaPreset = VALID_CTA_PRESETS.has(args.cta_preset)
        ? args.cta_preset
        : VALID_CTA_PRESETS.has(cleanedFb?.ctaPreset)
            ? cleanedFb.ctaPreset
            : 'pggi';

    const firstParagraph =
        content
            .split('\n')
            .map((l) => l.trim())
            .find((l) => l && !l.startsWith('## ') && !l.startsWith('- ') && !l.startsWith('> ')) || '';
    const autoExcerpt =
        firstParagraph.length > 210
            ? `${firstParagraph.slice(0, 207).replace(/\s+\S*$/, '')}...`
            : firstParagraph;

    const excerpt = stripEmDashes(args.excerpt || cleanedFb?.excerpt || autoExcerpt);
    const readTime = String(args.read_time || cleanedFb?.readTime || estimateReadTime(content)).trim();
    const imageUrl = args.image_url ? sanitizeUrl(args.image_url, { allowRelative: true }) : '';
    const imageAlt = stripEmDashes(args.image_alt || title);
    const ctaButtonUrl = args.cta_button_url ? sanitizeUrl(args.cta_button_url, { allowRelative: true }) : '';

    const uniqueSlug = await ensureUniqueSlug(supabase, args.slug || cleanedFb?.slug || title);
    const nowIso = new Date().toISOString();
    const publishedAt = args.published_at && !Number.isNaN(Date.parse(args.published_at))
        ? new Date(args.published_at).toISOString()
        : nowIso;

    const payload = {
        title,
        slug: uniqueSlug,
        excerpt,
        content,
        category,
        image_url: imageUrl,
        image_alt: imageAlt,
        read_time: readTime,
        is_featured: homePlacement === 'hero',
        home_placement: homePlacement,
        status,
        cta_preset: ctaPreset,
        cta_title: stripEmDashes(args.cta_title || ''),
        cta_text: stripEmDashes(args.cta_text || ''),
        cta_button_label: stripEmDashes(args.cta_button_label || ''),
        cta_button_url: ctaButtonUrl,
        published_at: publishedAt,
        updated_at: nowIso,
    };

    const { data, error } = await supabase.from('media_articles').insert(payload).select('*').single();
    if (error) throw new Error(`Erreur création article : ${error.message}`);

    const summary = formatArticleSummary(data);
    return {
        text: JSON.stringify(
            {
                message:
                    status === 'published'
                        ? `Article publié en ligne sur BoomBooks : ${summary.public_url}`
                        : `Brouillon enregistré sur BoomBooks (slug: ${summary.slug})`,
                article: summary,
            },
            null,
            2
        ),
        structured: { article: summary },
    };
}

async function handleUpdateArticle(args = {}) {
    const supabase = getSupabaseAdmin();
    const existing = await resolveTargetArticle(supabase, { id: args.id, slug: args.slug });

    const updates = { updated_at: new Date().toISOString() };

    if (args.title !== undefined) {
        const t = stripEmDashes(args.title);
        if (!t) throw new Error('Le titre ne peut pas être vide.');
        updates.title = t;
    }
    if (args.new_slug !== undefined && String(args.new_slug).trim()) {
        updates.slug = await ensureUniqueSlug(supabase, args.new_slug, existing.id);
    }
    if (args.excerpt !== undefined) updates.excerpt = stripEmDashes(args.excerpt);
    if (args.content !== undefined) {
        const c = stripEmDashes(args.content);
        if (!c) throw new Error('Le contenu ne peut pas être vide.');
        updates.content = c;
        if (args.read_time === undefined) {
            updates.read_time = estimateReadTime(c);
        }
    }
    if (args.category !== undefined) {
        if (!VALID_CATEGORIES.has(args.category)) throw new Error('Catégorie invalide (batisseurs, histoire ou livres).');
        updates.category = args.category;
    }
    if (args.home_placement !== undefined) {
        if (!VALID_PLACEMENTS.has(args.home_placement)) throw new Error('Placement invalide (hero, side ou grid).');
        updates.home_placement = args.home_placement;
        updates.is_featured = args.home_placement === 'hero';
    }
    if (args.status !== undefined) {
        if (!VALID_STATUSES.has(args.status)) throw new Error('Statut invalide (published ou draft).');
        updates.status = args.status;
    }
    if (args.image_url !== undefined) {
        updates.image_url = args.image_url ? sanitizeUrl(args.image_url, { allowRelative: true }) : '';
    }
    if (args.image_alt !== undefined) updates.image_alt = stripEmDashes(args.image_alt);
    if (args.read_time !== undefined) updates.read_time = String(args.read_time).trim() || '4 min';
    if (args.cta_preset !== undefined) {
        if (!VALID_CTA_PRESETS.has(args.cta_preset)) throw new Error('Preset CTA invalide.');
        updates.cta_preset = args.cta_preset;
    }
    if (args.cta_title !== undefined) updates.cta_title = stripEmDashes(args.cta_title);
    if (args.cta_text !== undefined) updates.cta_text = stripEmDashes(args.cta_text);
    if (args.cta_button_label !== undefined) updates.cta_button_label = stripEmDashes(args.cta_button_label);
    if (args.cta_button_url !== undefined) {
        updates.cta_button_url = args.cta_button_url
            ? sanitizeUrl(args.cta_button_url, { allowRelative: true })
            : '';
    }
    if (args.published_at !== undefined && !Number.isNaN(Date.parse(args.published_at))) {
        updates.published_at = new Date(args.published_at).toISOString();
    }

    const { data, error } = await supabase
        .from('media_articles')
        .update(updates)
        .eq('id', existing.id)
        .select('*')
        .single();
    if (error) throw new Error(`Erreur mise à jour article : ${error.message}`);

    const summary = formatArticleSummary(data);
    return {
        text: JSON.stringify(
            {
                message: `Article mis à jour : ${summary.public_url}`,
                article: summary,
            },
            null,
            2
        ),
        structured: { article: summary },
    };
}

async function handleSetArticleStatus(args = {}) {
    if (!VALID_STATUSES.has(args.status)) {
        throw new Error('Statut requis : "published" ou "draft".');
    }
    const updateArgs = {
        id: args.id,
        slug: args.slug,
        status: args.status,
    };
    if (args.home_placement !== undefined) {
        updateArgs.home_placement = args.home_placement;
    }
    return handleUpdateArticle(updateArgs);
}

async function handleUploadArticleImage(args = {}) {
    const supabase = getSupabaseAdmin();
    let buffer = null;
    let mimeType = String(args.mime_type || '').toLowerCase().trim();

    if (args.image_base64) {
        let rawB64 = String(args.image_base64).trim();
        const dataUrlMatch = rawB64.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
        if (dataUrlMatch) {
            mimeType = dataUrlMatch[1].toLowerCase();
            rawB64 = dataUrlMatch[2];
        }
        if (!ALLOWED_IMAGE_MIMES[mimeType]) {
            throw new Error('Format d’image non supporté. Utilisez image/webp, image/jpeg ou image/png.');
        }
        buffer = Buffer.from(rawB64, 'base64');
    } else if (args.source_url) {
        const parsed = new URL(sanitizeUrl(args.source_url, { allowRelative: false }));
        if (parsed.protocol !== 'https:') {
            throw new Error('Seules les URLs HTTPS publiques sont autorisées pour source_url.');
        }
        if (isPrivateHostname(parsed.hostname)) {
            throw new Error('Hôte privé interdit pour source_url.');
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10_000);
        try {
            const resp = await fetch(parsed.toString(), { signal: controller.signal });
            if (!resp.ok) throw new Error(`Impossible de télécharger l’image (HTTP ${resp.status}).`);
            const headerMime = String(resp.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
            mimeType = ALLOWED_IMAGE_MIMES[headerMime] ? headerMime : mimeType;
            if (!ALLOWED_IMAGE_MIMES[mimeType]) {
                throw new Error(`Type de fichier non supporté (${headerMime || 'inconnu'}). Utilisez WebP, JPEG ou PNG.`);
            }
            const arrayBuf = await resp.arrayBuffer();
            buffer = Buffer.from(arrayBuf);
        } finally {
            clearTimeout(timeout);
        }
    } else {
        throw new Error('Fournissez soit "image_base64", soit "source_url".');
    }

    if (!buffer || buffer.length === 0) {
        throw new Error('Image vide.');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
        throw new Error(`Image trop lourde (${(buffer.length / 1024 / 1024).toFixed(2)} Mo). Limite : 2 Mo.`);
    }

    const ext = ALLOWED_IMAGE_MIMES[mimeType];
    const baseName = slugify(args.filename || args.article_slug || 'article') || 'article';
    const storagePath = `${baseName}-${Date.now()}.${ext}`;

    const { error: upErr } = await supabase.storage.from('article-images').upload(storagePath, buffer, {
        contentType: mimeType === 'image/jpg' ? 'image/jpeg' : mimeType,
        cacheControl: '31536000',
        upsert: false,
    });
    if (upErr) throw new Error(`Erreur envoi Supabase Storage : ${upErr.message}`);

    const { data: pub } = supabase.storage.from('article-images').getPublicUrl(storagePath);
    const publicUrl = pub.publicUrl;

    let attachedArticle = null;
    if (args.article_id || args.article_slug) {
        const target = await resolveTargetArticle(supabase, { id: args.article_id, slug: args.article_slug });
        const { data: updated, error: updErr } = await supabase
            .from('media_articles')
            .update({
                image_url: publicUrl,
                image_alt: stripEmDashes(args.image_alt || target.image_alt || target.title),
                updated_at: new Date().toISOString(),
            })
            .eq('id', target.id)
            .select('*')
            .single();
        if (updErr) throw new Error(`Image envoyée (${publicUrl}) mais erreur d’attachement : ${updErr.message}`);
        attachedArticle = formatArticleSummary(updated);
    }

    const result = {
        public_url: publicUrl,
        path: storagePath,
        size_bytes: buffer.length,
        mime_type: mimeType,
        ...(attachedArticle ? { attached_article: attachedArticle } : {}),
    };

    return {
        text: JSON.stringify(result, null, 2),
        structured: result,
    };
}

async function handleDeleteArticle(args = {}) {
    if (args.confirm !== true) {
        throw new Error('Suppression refusée : passez confirm: true pour supprimer définitivement cet article.');
    }
    const supabase = getSupabaseAdmin();
    const existing = await resolveTargetArticle(supabase, { id: args.id, slug: args.slug });

    const { error } = await supabase.from('media_articles').delete().eq('id', existing.id);
    if (error) throw new Error(`Erreur suppression article : ${error.message}`);

    const result = {
        deleted: true,
        id: existing.id,
        slug: existing.slug,
        title: existing.title,
    };
    return {
        text: JSON.stringify(result, null, 2),
        structured: result,
    };
}

export async function callTool(name, args) {
    switch (name) {
        case 'get_editorial_guide':
            return handleGetEditorialGuide();
        case 'list_articles':
            return handleListArticles(args);
        case 'get_article':
            return handleGetArticle(args);
        case 'clean_facebook_post':
            return handleCleanFacebookPost(args);
        case 'create_article':
            return handleCreateArticle(args);
        case 'update_article':
            return handleUpdateArticle(args);
        case 'set_article_status':
            return handleSetArticleStatus(args);
        case 'upload_article_image':
            return handleUploadArticleImage(args);
        case 'delete_article':
            return handleDeleteArticle(args);
        default:
            throw new Error(`Outil MCP inconnu : ${name}`);
    }
}
