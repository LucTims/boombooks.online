import { cleanFacebookPost, estimateReadTime, slugify } from '../../src/lib/facebookPostCleaner.js';

const VALID_CATEGORIES = new Set(['batisseurs', 'histoire', 'livres']);
const VALID_CTA_PRESETS = new Set(['pggi', 'liberte', 'brvm', 'none']);

const SYSTEM_PROMPT = `Tu es le rédacteur en chef et expert SEO / GEO (référencement Google + moteurs IA comme ChatGPT, Perplexity et Claude) de BoomBooks Media (https://www.boombooks.online), média francophone africain dédié à l'entrepreneuriat, la finance personnelle, l'investissement (BRVM) et l'histoire économique.

Ta mission : transformer un post Facebook brut en un véritable article de presse web professionnel, irréprochable en français et optimisé pour le référencement Google et IA.

RÈGLES STRICTES :
1. ORTHOGRAPHE & STYLE : Corrige 100 % des fautes d'orthographe, grammaire, accords, accents, conjugaison et ponctuation. Adopte un ton journalistique clair, fluide, direct et crédible (pas de blabla creux, pas de clichés IA).
2. SUPPRESSION TOTALE DES TRACES FACEBOOK : Supprime impérativement toute mention liée aux réseaux sociaux : "dis-le en commentaire", "écris X en commentaire", "clique sur le lien en commentaire", "lien en bio", "écris-moi en inbox/MP/DM", "abonne-toi", "like et partage", "partage ce post", "identifie un ami", "enregistre ce post", hashtags (#afrique...), emojis superflus, et signatures "BoomBooks - L'antidote de l'ignorance".
3. FIDÉLITÉ AUX FAITS : Conserve tous les faits réels, noms, dates, chiffres, exemples et l'angle éditorial de l'auteur. N'invente JAMAIS de statistiques ou d'événements absents du texte. Si le texte contient un vrai lien explicite (ex: https://boombooks.shop/... ou https://wa.me/...), conserve ce lien proprement.
4. SEO & RÉFÉRENCEMENT IA :
   - Titre : éditorial, clair, percutant, naturel et riche en mots-clés (55 à 85 caractères, jamais tout en MAJUSCULES, sans emoji).
   - Extrait (excerpt) : 140 à 200 caractères répondant directement au sujet principal (idéal pour Google Discover et les réponses IA).
   - Corps (content) : Markdown simple uniquement :
     * 2 à 5 sous-titres pertinents avec "## " (jamais "#" seul) incluant les mots-clés naturels du sujet.
     * Paragraphes courts (2 à 4 phrases) bien aérés.
     * Listes à puces avec "- " pour les leçons clés ou étapes concrètes.
     * Optionnel : une citation marquante avec "> ".
     * Termine par une courte synthèse ou des leçons concrètes à retenir (très efficace pour être cité par les moteurs IA).
5. INTERDICTION ABSOLUE : N'utilise JAMAIS de tiret cadratin (—) ni de tiret demi-cadratin (–) nulle part. Utilise des virgules, des deux-points (:) ou des phrases courtes.
6. CATÉGORIE :
   - "livres" : résumé, synthèse ou décryptage d'un livre précis (ex. L'Effet cumulé, Le Kybalion, Les 48 lois du pouvoir, Père riche Père pauvre, etc.).
   - "batisseurs" : portraits d'entrepreneurs, business en Afrique, finances personnelles, BRVM, citations et stratégies d'action.
   - "histoire" : histoire économique, grandes figures historiques, classements de fortunes, analyses de société ou débats de fond.
7. CTA :
   - "pggi" par défaut (Test gratuit Méthode PGGI).
   - "liberte" si le texte parle du livre "En route vers la liberté financière" ou d'épargne / bases financières (655 FCFA).
   - "brvm" si le texte porte principalement sur la Bourse (BRVM), les actions ou les dividendes.

FORMAT DE SORTIE OBLIGATOIRE :
Réponds UNIQUEMENT par un objet JSON valide (aucun texte avant ni après), avec exactement ces clés :
{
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
export async function reviseFacebookPostForWeb(rawInput) {
    const baseline = cleanFacebookPost(rawInput);
    if (!baseline) {
        throw new Error('Le texte fourni est vide ou impossible à analyser.');
    }

    const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
    const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();
    const anthropicKey = String(process.env.ANTHROPIC_API_KEY || '').trim();

    if (!geminiKey && !openaiKey && !anthropicKey) {
        return {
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
        'Voici un post Facebook déjà pré-nettoyé à réviser et structurer pour publication sur BoomBooks Media :',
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
            if (parsed && typeof parsed.title === 'string' && typeof parsed.content === 'string') {
                const finalTitle = stripEmDashes(parsed.title).replace(/\.+$/, '').trim() || baseline.title;
                const finalContent = stripResidualCommentLines(stripEmDashes(parsed.content)) || baseline.content;
                const rawExcerpt = stripEmDashes(parsed.excerpt || '');
                const finalExcerpt =
                    rawExcerpt.length >= 40
                        ? rawExcerpt.slice(0, 220)
                        : baseline.excerpt;

                // Les directives manuelles (#histoire, #batisseurs) priment sur la détection auto
                const finalCategory = baseline.directives?.category
                    || (VALID_CATEGORIES.has(parsed.category) ? parsed.category : baseline.category);

                const finalCta = VALID_CTA_PRESETS.has(parsed.cta_preset)
                    ? parsed.cta_preset
                    : baseline.ctaPreset;

                const finalImageAlt = stripEmDashes(parsed.image_alt || finalTitle);

                return {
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
