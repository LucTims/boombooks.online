import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';
import { usePublishedArticles } from '../lib/articlesStore';

const EDITORIAL_LINKS = [
    { label: 'Accueil', to: '/', end: true },
    { label: 'Bâtisseurs', to: '/batisseurs' },
    { label: 'Histoire', to: '/histoire' },
];

const ECOSYSTEM_LINKS = [
    { label: 'Boutique', to: '/boutique' },
    { label: 'Plateformes', to: '/plateformes' },
    { label: 'Test PGGI', to: '/methode-pggi' },
];

export default function MediaHeader() {
    const { user } = useAuth();
    const { articles } = usePublishedArticles();
    const [searchOpen, setSearchOpen] = useState(false);
    const [query, setQuery] = useState('');
    const inputRef = useRef(null);
    const navigate = useNavigate();

    const userInitial = user ? (user.email || 'U').charAt(0).toUpperCase() : '';

    useEffect(() => {
        if (!searchOpen) return undefined;
        const timer = setTimeout(() => {
            inputRef.current?.focus();
        }, 40);
        const onKey = (e) => {
            if (e.key === 'Escape') {
                setSearchOpen(false);
                setQuery('');
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            clearTimeout(timer);
            window.removeEventListener('keydown', onKey);
        };
    }, [searchOpen]);

    const searchResults = useMemo(() => {
        const clean = query.trim().toLowerCase();
        if (!clean) return [];
        return articles.filter(
            (a) =>
                a.title.toLowerCase().includes(clean) ||
                a.excerpt.toLowerCase().includes(clean) ||
                a.categoryLabel.toLowerCase().includes(clean)
        ).slice(0, 6);
    }, [query, articles]);

    const toggleSearch = () => {
        setSearchOpen((prev) => {
            if (prev) setQuery('');
            return !prev;
        });
    };

    const openArticle = (slug) => {
        setSearchOpen(false);
        setQuery('');
        navigate(`/article/${slug}`);
    };

    return (
        <header className="bbm-header">
            {/* Rangée 1 : Logo BoomBooks à gauche — Loupe, Test PGGI & Compte à droite */}
            <div className="bbm-container">
                <div className="bbm-header-top">
                    <Link to="/" className="bbm-logo" aria-label="BoomBooks, Accueil">
                        BoomBooks
                    </Link>

                    <div className="bbm-header-right">
                        <button
                            type="button"
                            className={`bbm-search-toggle${searchOpen ? ' is-active' : ''}`}
                            onClick={toggleSearch}
                            aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher un article'}
                            aria-expanded={searchOpen}
                        >
                            {searchOpen ? (
                                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                            ) : (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="11" cy="11" r="7" />
                                    <line x1="20" y1="20" x2="16.2" y2="16.2" />
                                </svg>
                            )}
                        </button>

                        <Link to="/methode-pggi" className="bbm-cta-red">
                            Test PGGI
                        </Link>
                        <Link
                            to={user ? '/account' : '/login'}
                            className="bbm-account-btn"
                            title={user ? 'Mon compte BoomBooks' : 'Se connecter'}
                            aria-label={user ? 'Mon compte BoomBooks' : 'Se connecter'}
                        >
                            {user ? (
                                userInitial
                            ) : (
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="12" cy="8" r="4" />
                                    <path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" />
                                </svg>
                            )}
                        </Link>
                    </div>
                </div>
            </div>

            {/* Rangée 2 : Les 6 rubriques pleine largeur */}
            <nav className="bbm-nav-bar" aria-label="Rubriques principales">
                <div className="bbm-container">
                    <div className="bbm-nav-list">
                        {EDITORIAL_LINKS.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end={item.end}
                                className={({ isActive }) => `bbm-nav-link${isActive ? ' is-active' : ''}`}
                                onClick={() => {
                                    setSearchOpen(false);
                                    setQuery('');
                                }}
                            >
                                {item.label}
                            </NavLink>
                        ))}

                        <span className="bbm-nav-divider" aria-hidden="true" />

                        {ECOSYSTEM_LINKS.map((item) => (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                className={({ isActive }) => `bbm-nav-link${isActive ? ' is-active' : ''}`}
                                onClick={() => {
                                    setSearchOpen(false);
                                    setQuery('');
                                }}
                            >
                                {item.label}
                            </NavLink>
                        ))}
                    </div>
                </div>
            </nav>

            {/* Panneau de recherche déployé par la loupe */}
            {searchOpen && (
                <div className="bbm-search-panel">
                    <div className="bbm-container">
                        <div className="bbm-search-inner">
                            <div className="bbm-search-box">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9A9A9A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="11" cy="11" r="7" />
                                    <line x1="20" y1="20" x2="16.2" y2="16.2" />
                                </svg>
                                <input
                                    ref={inputRef}
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Rechercher un article, un thème (ex. BRVM, livres, millionnaires)..."
                                    aria-label="Rechercher un article"
                                />
                                {query && (
                                    <button
                                        type="button"
                                        className="bbm-search-clear"
                                        onClick={() => setQuery('')}
                                    >
                                        Effacer
                                    </button>
                                )}
                            </div>

                            {query.trim() && (
                                <div className="bbm-search-results">
                                    {searchResults.length > 0 ? (
                                        searchResults.map((article) => (
                                            <button
                                                key={article.id}
                                                type="button"
                                                className="bbm-search-item"
                                                onClick={() => openArticle(article.slug)}
                                            >
                                                <div>
                                                    <span className="bbm-search-item-cat">{article.categoryLabel}</span>
                                                    <span className="bbm-search-item-title">{article.title}</span>
                                                </div>
                                                <span style={{ color: 'var(--bbm-red)', fontSize: 13, fontWeight: 800, whiteSpace: 'nowrap' }}>
                                                    Voir →
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        <p style={{ fontSize: 13.5, color: 'var(--bbm-muted)', padding: '6px 2px' }}>
                                            Aucun article trouvé pour « {query} ».
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
}
