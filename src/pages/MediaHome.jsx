import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { buildEditorialBlocks, usePublishedArticles } from '../lib/articlesStore';
import EditorialBlock from '../components/EditorialBlock';

const BLOCKS_PER_PAGE = 3; // 3 Grands Titres + 15 articles = 18 articles par page

export default function MediaHome() {
    const { user, profile } = useAuth();
    const { articles, loading } = usePublishedArticles();
    const [visibleBlocks, setVisibleBlocks] = useState(BLOCKS_PER_PAGE);

    const isAdmin = Boolean(
        user && ((user.email || '').toLowerCase().trim() === 'www.martau@gmail.com' || profile?.role === 'admin')
    );

    const blocks = useMemo(() => buildEditorialBlocks(articles), [articles]);
    const shownBlocks = blocks.slice(0, visibleBlocks);
    const remainingBlocks = blocks.length - shownBlocks.length;

    if (loading && blocks.length === 0) {
        return (
            <div className="bbm-container" style={{ padding: '72px 24px', textAlign: 'center', color: 'var(--bbm-muted)' }}>
                Chargement des articles...
            </div>
        );
    }

    if (blocks.length === 0) {
        return (
            <div className="bbm-container" style={{ padding: '72px 24px', maxWidth: 680 }}>
                <div className="bbm-article-cta-box" style={{ marginTop: 0, textAlign: 'center' }}>
                    <span className="bbm-kicker" style={{ marginBottom: 6 }}>
                        BOOMBOOKS MEDIA
                    </span>
                    <h3>Les prochains articles arrivent bientôt</h3>
                    <p>
                        Aucune publication n’est encore en ligne pour le moment. Revenez très vite ou découvrez la
                        Méthode PGGI et notre boutique officielle.
                    </p>
                    <div className="bbm-banner-actions" style={{ justifyContent: 'center' }}>
                        {isAdmin ? (
                            <Link to="/admin/articles" className="bbm-btn-blue">
                                Publier mon premier article →
                            </Link>
                        ) : (
                            <Link to="/methode-pggi" className="bbm-btn-blue">
                                Découvrir le Test PGGI →
                            </Link>
                        )}
                        <Link to="/boutique" className="bbm-btn-outline-blue">
                            Voir la Boutique
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div>
            {shownBlocks.map((block, index) => (
                <EditorialBlock
                    key={block.lead.slug}
                    block={block}
                    blockIndex={index}
                    useH1={index === 0}
                />
            ))}

            {remainingBlocks > 0 && (
                <div className="bbm-load-more-wrap">
                    <button
                        type="button"
                        className="bbm-btn-blue"
                        onClick={() => setVisibleBlocks((n) => n + BLOCKS_PER_PAGE)}
                    >
                        Charger plus d’articles →
                    </button>
                </div>
            )}
        </div>
    );
}
