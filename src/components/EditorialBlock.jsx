import { useState } from 'react';
import { Link } from 'react-router-dom';
import ArticleCard from './ArticleCard';

function ShareInlineButton({ article }) {
    const [copied, setCopied] = useState(false);

    const handleShare = async () => {
        const href = `/article/${article.slug}`;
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
    );
}

/**
 * Bloc éditorial modulaire de 6 articles :
 * - Haut : 1 Grand Titre à gauche + 2 articles empilés à droite
 * - Bas : 3 cartes en grille 3 colonnes
 * S'enchaîne automatiquement (Bloc 1, Bloc 2, Bloc 3...) au fil des publications.
 */
export default function EditorialBlock({ block, blockIndex = 0, useH1 = false }) {
    const { lead, secondary, grid } = block;
    if (!lead) return null;

    const LeadHeading = useH1 && blockIndex === 0 ? 'h1' : 'h2';
    const isTinted = blockIndex % 2 === 1;

    return (
        <section
            className={`bbm-editorial-block${isTinted ? ' bbm-editorial-block--tinted' : ''}`}
            aria-label={blockIndex === 0 ? 'À la Une' : `Sélection éditoriale ${blockIndex + 1}`}
        >
            <div className="bbm-container">
                {/* Haut du bloc : Grand Titre à gauche + 2 articles empilés à droite */}
                <div className={`bbm-hero-grid${secondary.length === 0 ? ' bbm-hero-grid--solo' : ''}`}>
                    <article className="bbm-lead-card">
                        <Link
                            to={`/article/${lead.slug}`}
                            className="bbm-lead-media"
                            aria-label={lead.title}
                        >
                            <img
                                src={lead.image}
                                alt={lead.imageAlt || lead.title}
                                loading={blockIndex === 0 ? 'eager' : 'lazy'}
                                fetchPriority={blockIndex === 0 ? 'high' : undefined}
                                decoding="async"
                            />
                        </Link>

                        <Link to={`/${lead.category}`} className="bbm-kicker">
                            {blockIndex === 0 ? `À LA UNE · ${lead.categoryLabel}` : lead.categoryLabel}
                        </Link>

                        <LeadHeading className="bbm-lead-title">
                            <Link to={`/article/${lead.slug}`}>{lead.title}</Link>
                        </LeadHeading>

                        <p className="bbm-lead-excerpt">{lead.excerpt}</p>

                        <div className="bbm-card-actions">
                            <Link to={`/article/${lead.slug}`} className="bbm-read-more">
                                Voir plus <span aria-hidden="true">→</span>
                            </Link>
                            <ShareInlineButton article={lead} />
                        </div>
                    </article>

                    {secondary.length > 0 && (
                        <div className="bbm-right-col">
                            {secondary.map((item) => (
                                <article key={item.id} className="bbm-side-story">
                                    <Link
                                        to={`/article/${item.slug}`}
                                        className="bbm-side-media"
                                        aria-label={item.title}
                                    >
                                        <img
                                            src={item.image}
                                            alt={item.imageAlt || item.title}
                                            loading={blockIndex === 0 ? 'eager' : 'lazy'}
                                            decoding="async"
                                        />
                                    </Link>

                                    <div>
                                        <Link to={`/${item.category}`} className="bbm-kicker">
                                            {item.categoryLabel}
                                        </Link>
                                        <h3 className="bbm-side-title">
                                            <Link to={`/article/${item.slug}`}>{item.title}</Link>
                                        </h3>
                                        <p className="bbm-side-excerpt">{item.excerpt}</p>
                                        <div className="bbm-card-actions" style={{ borderTop: 'none', paddingTop: 0 }}>
                                            <Link to={`/article/${item.slug}`} className="bbm-read-more">
                                                Voir plus <span aria-hidden="true">→</span>
                                            </Link>
                                            <ShareInlineButton article={item} />
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>

                {/* Bas du bloc : 3 articles en grille */}
                {grid.length > 0 && (
                    <div className="bbm-block-grid-wrap">
                        <div className="bbm-cards-grid">
                            {grid.map((article) => (
                                <ArticleCard key={article.id} article={article} />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
