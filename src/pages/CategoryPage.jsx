import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/articles';
import { useAuth } from '../lib/AuthContext';
import { buildEditorialBlocks, usePublishedArticles } from '../lib/articlesStore';
import EditorialBlock from '../components/EditorialBlock';

const BLOCKS_PER_PAGE = 3;

export default function CategoryPage({ category }) {
    const info = CATEGORIES[category] || CATEGORIES.batisseurs;
    const { user, profile } = useAuth();
    const { articles: allArticles, loading } = usePublishedArticles();
    const [visibleBlocks, setVisibleBlocks] = useState(BLOCKS_PER_PAGE);

    const isAdmin = Boolean(
        user && ((user.email || '').toLowerCase().trim() === 'www.martau@gmail.com' || profile?.role === 'admin')
    );

    const blocks = useMemo(() => {
        const filtered = allArticles.filter((a) => a.category === info.slug);
        return buildEditorialBlocks(filtered);
    }, [allArticles, info.slug]);

    const shownBlocks = blocks.slice(0, visibleBlocks);
    const remainingBlocks = blocks.length - shownBlocks.length;

    return (
        <div>
            <div className="bbm-container">
                <header className="bbm-rubric-header" style={{ marginBottom: 0 }}>
                    <span className="bbm-kicker" style={{ marginBottom: 4 }}>
                        {info.eyebrow}
                    </span>
                    <h1 className="bbm-rubric-title">{info.name}</h1>
                    <p className="bbm-rubric-desc">{info.description}</p>
                </header>
            </div>

            {loading && blocks.length === 0 ? (
                <div className="bbm-container" style={{ padding: '48px 24px', color: 'var(--bbm-muted)' }}>
                    Chargement des articles...
                </div>
            ) : blocks.length === 0 ? (
                <div className="bbm-container" style={{ padding: '24px 24px 72px' }}>
                    <div className="bbm-article-cta-box" style={{ margin: '12px 0 0', maxWidth: 640 }}>
                        <span className="bbm-kicker" style={{ marginBottom: 6 }}>
                            {info.name}
                        </span>
                        <h3>Aucun article dans cette rubrique pour le moment</h3>
                        <p>
                            Les premières publications de la rubrique {info.name} seront bientôt disponibles ici.
                        </p>
                        <div className="bbm-banner-actions">
                            {isAdmin ? (
                                <Link to="/admin/articles" className="bbm-btn-blue">
                                    Publier dans {info.name} →
                                </Link>
                            ) : (
                                <Link to="/" className="bbm-btn-blue">
                                    Retour à l’Accueil →
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {shownBlocks.map((block, index) => (
                        <EditorialBlock
                            key={block.lead.slug}
                            block={block}
                            blockIndex={index}
                            useH1={false}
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
                </>
            )}
        </div>
    );
}
