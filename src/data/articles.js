/**
 * Définition des rubriques éditoriales BoomBooks Media.
 * Les articles publiés sont chargés en direct depuis Supabase (`public.media_articles`)
 * et gérés depuis le studio /admin/articles.
 */

export const CATEGORIES = {
    batisseurs: {
        slug: 'batisseurs',
        name: 'Bâtisseurs',
        eyebrow: 'RUBRIQUE · BÂTISSEURS',
        description:
            'Entrepreneurs, investisseurs, stratégies de création de richesse et secteurs porteurs de l’économie africaine et mondiale.',
    },
    histoire: {
        slug: 'histoire',
        name: 'Histoire',
        eyebrow: 'RUBRIQUE · HISTOIRE',
        description:
            'Empires économiques, parcours hors norme et récits tirés des grandes fortunes et institutions financières.',
    },
    livres: {
        slug: 'livres',
        name: 'Livres',
        eyebrow: 'RUBRIQUE · LIVRES',
        description:
            'Résumés et leçons clés des meilleurs livres sur la réussite financière, la discipline, l’entrepreneuriat et la maîtrise de soi.',
    },
};

export const ARTICLES = [];

export function getArticleBySlug(slug) {
    return ARTICLES.find((a) => a.slug === slug) || null;
}

export function getArticlesByCategory(category) {
    return ARTICLES.filter((a) => a.category === category);
}

export function getFeaturedArticles() {
    return { lead: null, secondary: [] };
}

export function getPopularArticles() {
    return [];
}

export function getLatestArticles() {
    return [];
}

export function getTrendingArticles() {
    return [];
}

export function getRelatedArticles() {
    return [];
}
