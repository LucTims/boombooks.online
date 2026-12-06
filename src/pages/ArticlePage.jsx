import { Fragment, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { resolveArticleCta, usePublishedArticles } from '../lib/articlesStore';
import { supabase } from '../lib/supabaseClient';
import { trackMediaClick } from '../hooks/useAnalytics';
import ArticleCard from '../components/ArticleCard';

const LIKED_STORAGE_KEY = 'bb_liked_articles_v1';

function readLikedSlugs() {
    try {
        const raw = localStorage.getItem(LIKED_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeLikedSlugs(slugs) {
    try {
        localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(slugs.slice(-200)));
    } catch {
        // ignore quota
    }
}

function ArticleLikeBar({ slug, initialCount, onShare, copied }) {
    const [liked, setLiked] = useState(() => readLikedSlugs().includes(slug));
    const [countOverride, setCountOverride] = useState(null);
    const [busy, setBusy] = useState(false);

    const displayCount = countOverride !== null ? countOverride : Number(initialCount || 0);

    const handleToggleLike = async () => {
        if (busy) return;
        const nextLiked = !liked;
        const delta = nextLiked ? 1 : -1;
        const optimistic = Math.max(0, displayCount + delta);

        setLiked(nextLiked);
        setCountOverride(optimistic);
        setBusy(true);

        const stored = readLikedSlugs();
        const updatedList = nextLiked
            ? [...new Set([...stored, slug])]
            : stored.filter((s) => s !== slug);
        writeLikedSlugs(updatedList);

        if (nextLiked) {
            trackMediaClick('J’aime article', `/article/${slug}`);
        }

        try {
            const { data, error } = await supabase.rpc('toggle_article_like', {
                p_slug: slug,
                p_delta: delta,
            });
            if (!error && typeof data === 'number') {
                setCountOverride(data);
            }
        } catch {
            // keep optimistic value
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="bbm-like-bar">
            <div className="bbm-like-bar-copy">
                <strong>Cet article vous a plu ?</strong>
                <span>Cliquez sur le cœur pour soutenir la rédaction BoomBooks.</span>
            </div>
            <div className="bbm-like-bar-actions">
                <button
                    type="button"
                    className={`bbm-like-btn ${liked ? 'is-liked' : ''}`}
                    onClick={handleToggleLike}
                    aria-pressed={liked}
                    aria-label={liked ? 'Retirer mon J’aime' : 'Aimer cet article'}
                >
                    <svg
                        className="bbm-like-heart"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill={liked ? 'currentColor' : 'none'}
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                    <span>{liked ? 'Aimé' : 'J’aime'}</span>
                    {displayCount > 0 && (
                        <span className="bbm-like-count">{displayCount.toLocaleString('fr-FR')}</span>
                    )}
                </button>
                <button type="button" className="bbm-share-btn" onClick={onShare}>
                    {copied ? 'Lien copié ✓' : 'Partager'}
                </button>
            </div>
        </div>
    );
}

/** Transforme les liens Markdown [Label](https://...) et les URL brutes (https://...) en vrais liens cliquables. */
function renderRichText(text) {
    const str = String(text || '');
    const regex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()]+)/g;
    const parts = [];
    let lastIdx = 0;
    let match;

    while ((match = regex.exec(str)) !== null) {
        if (match.index > lastIdx) {
            parts.push(str.slice(lastIdx, match.index));
        }
        if (match[1] && match[2]) {
            parts.push(
                <a
                    key={`m-${match.index}`}
                    href={match[2]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bbm-inline-link"
                >
                    {match[1]}
                </a>
            );
        } else if (match[3]) {
            let url = match[3];
            let trailing = '';
            while (/[.,;:!?)]$/.test(url)) {
                trailing = url.slice(-1) + trailing;
                url = url.slice(0, -1);
            }
            parts.push(
                <Fragment key={`u-${match.index}`}>
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bbm-inline-link"
                    >
                        {url}
                    </a>
                    {trailing}
                </Fragment>
            );
        }
        lastIdx = regex.lastIndex;
    }

    if (lastIdx < str.length) {
        parts.push(str.slice(lastIdx));
    }
    return parts.length > 0 ? parts : str;
}

export default function ArticlePage() {
    const { slug } = useParams();
    const { articles, loading } = usePublishedArticles();
    const article = articles.find((a) => a.slug === slug) || null;
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!article) return;
        const pageTitle = `${article.title} · BoomBooks`;
        const pageUrl = `https://www.boombooks.online/article/${article.slug}`;
        const imageUrl = article.image?.startsWith('http')
            ? article.image
            : `https://www.boombooks.online${article.image || '/logo.jpeg'}`;

        document.title = pageTitle;

        const setMeta = (selector, attr, key, value) => {
            if (!value) return;
            let el = document.querySelector(selector);
            if (!el) {
                el = document.createElement('meta');
                el.setAttribute(attr, key);
                document.head.appendChild(el);
            }
            el.setAttribute('content', value);
        };

        setMeta('meta[name="description"]', 'name', 'description', article.excerpt);
        setMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
        setMeta('meta[property="og:title"]', 'property', 'og:title', pageTitle);
        setMeta('meta[property="og:description"]', 'property', 'og:description', article.excerpt);
        setMeta('meta[property="og:url"]', 'property', 'og:url', pageUrl);
        setMeta('meta[property="og:image"]', 'property', 'og:image', imageUrl);
        setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle);
        setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', article.excerpt);
        setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);

        // JSON-LD NewsArticle pour Google News, Google Discover et les moteurs IA
        const ldId = 'bbm-article-jsonld';
        let script = document.getElementById(ldId);
        if (!script) {
            script = document.createElement('script');
            script.id = ldId;
            script.type = 'application/ld+json';
            document.head.appendChild(script);
        }
        script.textContent = JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'NewsArticle',
            headline: article.title,
            description: article.excerpt,
            image: [imageUrl],
            articleSection: article.categoryLabel,
            inLanguage: 'fr',
            mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
            datePublished: article.publishedIso || new Date().toISOString(),
            dateModified: article.publishedIso || new Date().toISOString(),
            author: { '@type': 'Organization', name: 'BoomBooks', url: 'https://www.boombooks.online/' },
            publisher: {
                '@type': 'Organization',
                name: 'BoomBooks',
                url: 'https://www.boombooks.online/',
                logo: { '@type': 'ImageObject', url: 'https://www.boombooks.online/logo.jpeg' },
            },
        });

        return () => {
            const old = document.getElementById(ldId);
            if (old) old.remove();
        };
    }, [article]);

    if (!article && loading) {
        return (
            <div className="bbm-container" style={{ padding: '72px 24px', textAlign: 'center' }}>
                <p style={{ color: 'var(--bbm-muted)' }}>Chargement de l’article...</p>
            </div>
        );
    }

    if (!article) {
        return (
            <div className="bbm-container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 640 }}>
                <span className="bbm-kicker">Article introuvable</span>
                <h1 className="bbm-rubric-title" style={{ fontSize: 36 }}>
                    Cet article n’existe pas ou a été déplacé.
                </h1>
                <p style={{ color: 'var(--bbm-muted)', marginBottom: 28 }}>
                    Retrouvez toutes nos analyses et dossiers directement sur l’Accueil.
                </p>
                <Link to="/" className="bbm-btn-blue">
                    Retour à l’Accueil
                </Link>
            </div>
        );
    }

    const sameCat = articles.filter((a) => a.slug !== article.slug && a.category === article.category);
    const others = articles.filter((a) => a.slug !== article.slug && a.category !== article.category);
    const related = [...sameCat, ...others].slice(0, 3);

    const cta = resolveArticleCta(article);

    const currentUrl =
        typeof window !== 'undefined'
            ? window.location.href
            : `https://www.boombooks.online/article/${article.slug}`;
    const whatsappShare = `https://wa.me/?text=${encodeURIComponent(`${article.title} : ${currentUrl}`)}`;
    const linkedinShare = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(currentUrl)}`;

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(currentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2200);
        } catch {
            /* fallback silencieux */
        }
    };

    return (
        <article className="bbm-article-page">
            <div className="bbm-container">
                <header className="bbm-article-head">
                    <nav className="bbm-breadcrumb" aria-label="Fil d'Ariane">
                        <Link to="/">Accueil</Link>
                        <span aria-hidden="true">/</span>
                        <Link to={`/${article.category}`} className="bbm-breadcrumb-current">
                            {article.categoryLabel}
                        </Link>
                    </nav>

                    <h1 className="bbm-article-h1">{article.title}</h1>
                    {article.excerpt && <p className="bbm-article-deck">{article.excerpt}</p>}

                    <div className="bbm-article-meta-bar">
                        <span className="bbm-author-meta">
                            Publié le {article.publishedAt} · Temps de lecture : {article.readTime}
                        </span>

                        <div className="bbm-share-row" aria-label="Partager cet article">
                            <a
                                href={whatsappShare}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bbm-share-btn"
                            >
                                WhatsApp
                            </a>
                            <a
                                href={linkedinShare}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bbm-share-btn"
                            >
                                LinkedIn
                            </a>
                            <button type="button" className="bbm-share-btn" onClick={handleCopy}>
                                {copied ? 'Lien copié ✓' : 'Partager'}
                            </button>
                        </div>
                    </div>
                </header>

                {article.image && (
                    <figure className="bbm-article-hero-img">
                        <img src={article.image} alt={article.imageAlt || article.title} fetchPriority="high" decoding="async" />
                        <figcaption>
                            {article.categoryLabel} · {article.publishedAt}
                        </figcaption>
                    </figure>
                )}

                <div className="bbm-article-body">
                    {(article.blocks || []).map((block, index) => {
                        if (block.type === 'h2') {
                            return <h2 key={index}>{block.text}</h2>;
                        }
                        if (block.type === 'quote') {
                            return (
                                <blockquote key={index} className="bbm-article-quote">
                                    « {renderRichText(block.text)} »
                                </blockquote>
                            );
                        }
                        if (block.type === 'takeaways') {
                            return (
                                <div key={index} className="bbm-article-takeaways">
                                    {block.title && <h3>{block.title}</h3>}
                                    <ul>
                                        {block.items.map((item, i) => (
                                            <li key={i}>{renderRichText(item)}</li>
                                        ))}
                                    </ul>
                                </div>
                            );
                        }
                        return <p key={index}>{renderRichText(block.text)}</p>;
                    })}
                </div>

                <ArticleLikeBar
                    key={article.slug}
                    slug={article.slug}
                    initialCount={article.likesCount}
                    onShare={handleCopy}
                    copied={copied}
                />

                {cta && (
                    <div className="bbm-article-cta-box">
                        <span className="bbm-kicker" style={{ marginBottom: 4 }}>
                            {cta.kicker}
                        </span>
                        <h3>{cta.title}</h3>
                        {cta.text && <p>{cta.text}</p>}
                        <div className="bbm-banner-actions">
                            {cta.external ? (
                                <a
                                    href={cta.buttonUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bbm-btn-blue"
                                >
                                    {cta.buttonLabel}
                                </a>
                            ) : (
                                <Link to={cta.buttonUrl} className="bbm-btn-blue">
                                    {cta.buttonLabel}
                                </Link>
                            )}

                            {cta.secondaryLabel && cta.secondaryUrl && (
                                <Link to={cta.secondaryUrl} className="bbm-btn-outline-blue">
                                    {cta.secondaryLabel}
                                </Link>
                            )}
                        </div>
                    </div>
                )}

                {related.length > 0 && (
                    <section className="bbm-section" style={{ borderBottom: 'none', paddingBottom: 0, marginTop: 48 }}>
                        <div className="bbm-section-head">
                            <div>
                                <h2 className="bbm-section-title">
                                    À lire aussi<span>.</span>
                                </h2>
                            </div>
                            <Link to={`/${article.category}`} className="bbm-section-link">
                                Plus dans {article.categoryLabel} →
                            </Link>
                        </div>

                        <div className="bbm-cards-grid">
                            {related.map((item) => (
                                <ArticleCard key={item.id} article={item} />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </article>
    );
}
