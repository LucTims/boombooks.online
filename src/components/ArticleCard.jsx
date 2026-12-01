import { useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * Carte d'article simple :
 * Image, catégorie, titre EB Garamond, début du post, lien « Voir plus → » et bouton « Partager ».
 */
export default function ArticleCard({ article, mobileRow = true }) {
    const [copied, setCopied] = useState(false);
    const href = `/article/${article.slug}`;

    const handleShare = async () => {
        const url =
            typeof window !== 'undefined'
                ? `${window.location.origin}${href}`
                : `https://www.boombooks.online${href}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: article.title, text: article.excerpt, url });
                return;
            }
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* partage annulé */
        }
    };

    return (
        <article className={`bbm-article-card${mobileRow ? ' bbm-article-card--mobile-row' : ''}`}>
            <Link to={href} className="bbm-article-card-media" aria-label={article.title}>
                <img src={article.image} alt={article.imageAlt || article.title} loading="lazy" decoding="async" />
            </Link>

            <div className="bbm-article-card-body">
                <Link to={`/${article.category}`} className="bbm-kicker">
                    {article.categoryLabel}
                </Link>

                <h3 className="bbm-article-card-title">
                    <Link to={href}>{article.title}</Link>
                </h3>

                <p className="bbm-article-card-excerpt">{article.excerpt}</p>

                <div className="bbm-card-actions">
                    <Link to={href} className="bbm-read-more">
                        Voir plus <span aria-hidden="true">→</span>
                    </Link>

                    <button type="button" className="bbm-share-inline" onClick={handleShare}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                        <span>{copied ? 'Copié ✓' : 'Partager'}</span>
                    </button>
                </div>
            </div>
        </article>
    );
}
