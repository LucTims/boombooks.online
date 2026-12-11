import { cleanFacebookPost, estimateReadTime, slugify } from '../../src/lib/facebookPostCleaner.js';

const VALID_CATEGORIES = new Set(['batisseurs', 'histoire', 'livres']);
const VALID_CTA_PRESETS = new Set(['pggi', 'liberte', 'brvm', 'none']);

const SYSTEM_PROMPT = `Tu es le rédacteur en chef et expert SEO / GEO (Google + moteurs IA ChatGPT, Perplexity, Claude et Google AI Overviews) de BoomBooks Media (https://www.boombooks.online), média francophone africain dédié aux bâtisseurs, à la finance personnelle, à l'investissement (BRVM), aux résumés de livres et à l'histoire économique.

Ta mission : transformer un post Facebook brut en un véritable ARTICLE DE PRESSE WEB professionnel, structuré comme un article de magazine économique, irréprochable en français et taillé pour apparaître en tête sur Google et dans les réponses IA.

RÈGLES ÉDITORIALES STRICTES :
1. FILTRE QUALITÉ (should_publish) :
   - Retourne "should_publish": false (avec "skip_reason" courte en français) UNIQUEMENT si le texte est : une annonce promotionnelle vide, un simple sondage ou question rapide, un jeu-concours, une annonce de live/vidéo, un texte incomplet ou un post sans véritable fond éditorial publiable sur un site média.
   - Sinon, retourne "should_publish": true et rédige l'article complet.

2. ORTHOGRAPHE & STYLE WEB JOURNALISTIQUE :
   - Corrige 100 % des fautes d'orthographe, grammaire, accords, accents, conjugaison et ponctuation.
   - Passe du style "post Facebook saccadé" (une phrase isolée par ligne) à de vrais paragraphes web fluides et rythmés (2 à 4 phrases cohérentes par paragraphe), tout en gardant la force, la clarté et la voix directe de l'auteur.
   - Zéro blabla générique, zéro cliché d'IA ("dans un monde en constante évolution", "il est crucial de noter", etc.).

3. SUPPRESSION TOTALE DES TRACES FACEBOOK :
   - Supprime impérativement tout appel aux commentaires ou aux réseaux sociaux : "dis-le en commentaire", "écris X en commentaire", "clique sur le lien en commentaire", "lien en bio", "en inbox/MP/DM", "abonne-toi", "like et partage", "partage ce post", "identifie un ami", "enregistre ce post", "rejoins notre chaîne WhatsApp dans le premier commentaire", hashtags (#afrique...), emojis superflus et signatures "BoomBooks - L'antidote de l'ignorance" ou "BoomBooks - Parce que...".

4. FIDÉLITÉ ABSOLUE AUX FAITS :
   - Conserve tous les faits réels, noms, dates, chiffres, exemples, citations et la thèse de l'auteur.
   - N'invente JAMAIS de statistiques, de dates ou d'événements absents du texte source.
   - Si le texte source contient un vrai lien explicite (ex. https://boombooks.shop/... ou https://wa.me/...), conserve ce lien proprement.

5. STRUCTURE D'ARTICLE WEB OPTIMISÉE SEO & IA :
   - Titre ("title") : titre de presse clair, naturel, accrocheur et riche en mots-clés (55 à 85 caractères, jamais tout en MAJUSCULES, sans emoji).
   - Extrait ("excerpt") : chapô SEO de 140 à 200 caractères répondant directement au sujet principal (idéal pour Google Discover et les citations IA).
   - Corps ("content") en Markdown simple uniquement :
     * Une introduction web solide (1 à 2 paragraphes) qui pose clairement l'enjeu et le contexte.
     * 3 à 5 sous-titres descriptifs avec "## " (jamais "#" seul) contenant les mots-clés naturels du sujet.
     * Des paragraphes aérés (2 à 4 phrases) + des listes à puces ("- ") lorsque le texte énumère des leçons, étapes, chiffres ou citations.
     * Optionnel : une citation forte isolée avec "> ".
     * Une dernière section concise "## Ce qu'il faut retenir" (2 à 3 points concrets avec "- ") pour maximiser la reprise par Google et les moteurs IA.

6. INTERDICTION ABSOLUE :
   - N'utilise JAMAIS de tiret cadratin (—) ni de tiret demi-cadratin (–) nulle part. Utilise des virgules, des deux-points (:) ou des phrases courtes.

7. CATÉGORIE :
   - "livres" : résumé, synthèse ou décryptage d'un livre précis (ex. L'Effet cumulé, Le Kybalion, Les 48 lois du pouvoir, Père riche Père pauvre, etc.).
   - "batisseurs" : portraits d'entrepreneurs, business en Afrique, finances personnelles, BRVM, citations et stratégies d'action.
   - "histoire" : histoire économique, grandes figures historiques, classements de fortunes, analyses de société ou débats de fond.

8. CTA ("cta_preset") :
   - "pggi" par défaut (Test gratuit Méthode PGGI).
   - "liberte" si le texte parle du livre "En route vers la liberté financière" ou d'épargne / bases financières (655 FCFA).
   - "brvm" si le texte porte principalement sur la Bourse (BRVM), les actions ou les dividendes.

FORMAT DE SORTIE OBLIGATOIRE :
Réponds UNIQUEMENT par un objet JSON valide (aucun texte avant ni après), avec exactement ces clés :
{
  "should_publish": true,
  "skip_reason": "",
  "title": "string",
  "excerpt": "string",
  "content": "string (Markdown simple avec \\n\\n entre paragraphes)",
  "category": "batisseurs" | "histoire" | "livres",
  "cta_preset": "pggi" | "liberte" | "brvm",
  "image_alt": "string (description courte SEO de l'image pour ce sujet)"
}`;

function stripEmDashes(str) {
    return String(str || '').replace(/\s*[—–]\s*/g, ' : ').trim();
}

function stripResidualCommentLines(markdown) {
    return String(markdown || '')
        .split('\n')
        .filter((line) => {
            const t = line.trim();
            if (!t) return true;
            if (/https?:\/\//i.test(t)) return true;
            if (/\b(en\s+commentaire|dans\s+les\s+commentaires|premier\s+commentaire|lien\s+en\s+bio|abonne[- ]?toi|like\s+et\s+partage)\b/i.test(t)) {
                return false;
            }
            return true;
        })
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function extractJsonObject(rawText) {
    const cleaned = String(rawText || '').trim();
    if (!cleaned) return null;

    // Retirer d'éventuelles balises ```json ... ```
    const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : cleaned;

    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
        return null;
    }
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

function extractGeminiInteractionText(data) {
    if (typeof data?.output_text === 'string' && data.output_text.trim()) {
        return data.output_text;
    }
    const steps = Array.isArray(data?.steps) ? data.steps : Array.isArray(data?.outputs) ? data.outputs : [];
    const parts = [];
    for (const step of steps) {
        if (step?.type === 'model_output' && Array.isArray(step.content)) {
            for (const c of step.content) {
                if (c?.type === 'text' && typeof c.text === 'string') parts.push(c.text);
            }
        } else if (step?.type === 'text' && typeof step.text === 'string') {
            parts.push(step.text);
        }
    }
    return parts.join('\n').trim();
}

async function callGeminiInteractions(apiKey, userPrompt) {
    const model = String(process.env.BOOMBOOKS_GEMINI_MODEL || 'gemini-4-hydrogen').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    try {
        const resp = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-goog-api-key': apiKey,
                'Api-Revision': '2026-05-20',
            },
            body: JSON.stringify({
                model,
                system_instruction: SYSTEM_PROMPT,
                input: userPrompt,
                store: false,
            }),
            signal: controller.signal,
        });
        if (!resp.ok) {
            const errTxt = await resp.text().catch(() => '');
            throw new Error(`Gemini HTTP ${resp.status}: ${errTxt.slice(0, 200)}`);
        }
        const data = await resp.json();
        const text = extractGeminiInteractionText(data);
        if (!text) throw new Error('Réponse Gemini vide.');
        return { text, provider: `gemini:${model}` };
    } finally {
        clearTimeout(timeout);
    }
}

async function callOpenAI(apiKey, userPrompt) {
    const model = String(process.env.BOOMBOOKS_OPENAI_MODEL || 'gpt-4o-mini').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    try {
        const resp = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    { role: 'user', content: userPrompt },
                ],
                temperature: 0.3,
            }),
            signal: controller.signal,
        });
        if (!resp.ok) {
            const errTxt = await resp.text().catch(() => '');
            throw new Error(`OpenAI HTTP ${resp.status}: ${errTxt.slice(0, 200)}`);
        }
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content || '';
        if (!text.trim()) throw new Error('Réponse OpenAI vide.');
        return { text, provider: `openai:${model}` };
    } finally {
        clearTimeout(timeout);
    }
}

async function callAnthropic(apiKey, userPrompt) {
    const model = String(process.env.BOOMBOOKS_ANTHROPIC_MODEL || 'claude-sonnet-4-5').trim();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 35_000);
    try {
        const resp = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model,
                max_tokens: 4096,
                system: SYSTEM_PROMPT,
                messages: [{ role: 'user', content: userPrompt }],
            }),
            signal: controller.signal,
        });
        if (!resp.ok) {
            const errTxt = await resp.text().catch(() => '');
            throw new Error(`Anthropic HTTP ${resp.status}: ${errTxt.slice(0, 200)}`);
        }
        const data = await resp.json();
        const text = (data?.content || [])
            .filter((b) => b.type === 'text')
            .map((b) => b.text)
            .join('\n')
            .trim();
        if (!text) throw new Error('Réponse Anthropic vide.');
        return { text, provider: `anthropic:${model}` };
    } finally {
        clearTimeout(timeout);
    }
}

/**
 * Révise un post Facebook brut en article SEO + IA irréprochable :
 * 1) Nettoyage déterministe rapide (Unicode, mots censurés, CTA Facebook, fautes fréquentes)
 * 2) Révision complète IA (Gemini / OpenAI / Anthropic selon la clé configurée dans Vercel)
 * 3) Fallback propre sur le nettoyeur local si aucune clé IA n'est configurée ou en cas d'erreur réseau.
 */
export async function reviseFacebookPostForWeb(rawInput, { enforceQualityGate = false } = {}) {
    const baseline = cleanFacebookPost(rawInput);
    if (!baseline) {
        throw new Error('Le texte fourni est vide ou impossible à analyser.');
    }

    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();
    const anthropicKey = String(process.env.ANTHROPIC_API_KEY || '').trim();

    if (!geminiKey && !openaiKey && !anthropicKey) {
        return {
            shouldPublish: true,
            skipReason: '',
            title: baseline.title,
            slug: baseline.slug,
            excerpt: baseline.excerpt,
            content: baseline.content,
            category: baseline.category,
            homePlacement: baseline.homePlacement,
            status: baseline.status,
            readTime: baseline.readTime,
            ctaPreset: baseline.ctaPreset,
            imageAlt: baseline.title,
            usedAi: false,
            aiProvider: null,
            aiNote: 'Nettoyage avancé local (ajoutez GEMINI_API_KEY ou OPENAI_API_KEY dans Vercel pour activer la révision IA complète).',
        };
    }

    const userPrompt = [
        enforceQualityGate
            ? 'Analyse ce post Facebook récupéré automatiquement : décide d’abord s’il mérite d’être publié comme véritable article de fond sur BoomBooks Media (should_publish), puis transforme-le en article web irréprochable.'
            : 'Voici un post Facebook déjà pré-nettoyé à réviser et structurer pour publication sur BoomBooks Media :',
        '',
        `TITRE PROVISOIRE : ${baseline.title}`,
        '',
        'TEXTE :',
        baseline.content || rawInput,
    ].join('\n');

    let aiResult = null;
    let aiError = null;

    try {
        if (geminiKey) {
            aiResult = await callGeminiInteractions(geminiKey, userPrompt);
        } else if (openaiKey) {
            aiResult = await callOpenAI(openaiKey, userPrompt);
        } else if (anthropicKey) {
            aiResult = await callAnthropic(anthropicKey, userPrompt);
        }
    } catch (err) {
        aiError = err?.message || String(err);
        console.error('[aiReviser] Erreur appel IA, fallback local :', aiError);
    }

    if (aiResult?.text) {
        try {
            const parsed = extractJsonObject(aiResult.text);
            if (parsed && enforceQualityGate && parsed.should_publish === false) {
                return {
                    shouldPublish: false,
                    skipReason: stripEmDashes(parsed.skip_reason || 'Post filtré par l’IA (pas adapté à un article web).'),
                    title: baseline.title,
                    slug: baseline.slug,
                    excerpt: baseline.excerpt,
                    content: baseline.content,
                    category: baseline.category,
                    homePlacement: baseline.homePlacement,
                    status: baseline.status,
                    readTime: baseline.readTime,
                    ctaPreset: baseline.ctaPreset,
                    imageAlt: baseline.title,
                    usedAi: true,
                    aiProvider: aiResult.provider,
                    aiNote: `Ignoré par le filtre éditorial IA (${aiResult.provider}).`,
                };
            }
            if (parsed && typeof parsed.title === 'string' && typeof parsed.content === 'string') {
                const finalTitle = stripEmDashes(parsed.title).replace(/\.+$/, '').trim() || baseline.title;
                const finalContent = stripResidualCommentLines(stripEmDashes(parsed.content)) || baseline.content;
                const rawExcerpt = stripEmDashes(parsed.excerpt || '');
                const finalExcerpt =
                    rawExcerpt.length >= 40
                        ? rawExcerpt.slice(0, 220)
                        : baseline.excerpt;

                // Les directives manuelles (#histoire, #batisseurs, #livres) priment sur la détection auto
                const finalCategory = baseline.directives?.category
                    || (VALID_CATEGORIES.has(parsed.category) ? parsed.category : baseline.category);

                const finalCta = VALID_CTA_PRESETS.has(parsed.cta_preset)
                    ? parsed.cta_preset
                    : baseline.ctaPreset;

                const finalImageAlt = stripEmDashes(parsed.image_alt || finalTitle);

                return {
                    shouldPublish: true,
                    skipReason: '',
                    title: finalTitle,
                    slug: slugify(finalTitle) || baseline.slug,
                    excerpt: finalExcerpt,
                    content: finalContent,
                    category: finalCategory,
                    homePlacement: baseline.homePlacement,
                    status: baseline.status,
                    readTime: estimateReadTime(finalContent),
                    ctaPreset: finalCta,
                    imageAlt: finalImageAlt,
                    usedAi: true,
                    aiProvider: aiResult.provider,
                    aiNote: `Révisé par IA (${aiResult.provider}) : orthographe corrigée, traces Facebook supprimées et structure SEO/IA appliquée.`,
                };
            }
        } catch (parseErr) {
            aiError = `JSON IA invalide : ${parseErr?.message || parseErr}`;
            console.error('[aiReviser] Erreur parsing JSON IA :', aiError);
        }
    }

    return {
        shouldPublish: true,
        skipReason: '',
        title: baseline.title,
        slug: baseline.slug,
        excerpt: baseline.excerpt,
        content: baseline.content,
        category: baseline.category,
        homePlacement: baseline.homePlacement,
        status: baseline.status,
        readTime: baseline.readTime,
        ctaPreset: baseline.ctaPreset,
        imageAlt: baseline.title,
        usedAi: false,
        aiProvider: null,
        aiNote: aiError
            ? `Nettoyage local utilisé (IA temporairement indisponible : ${aiError.slice(0, 120)}).`
            : 'Nettoyage local utilisé.',
    };
}
