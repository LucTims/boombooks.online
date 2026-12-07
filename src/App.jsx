import { Component, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { CurrencyProvider } from './lib/CurrencyContext';
import { FavoritesProvider } from './lib/FavoritesContext';
import { consumePostAuthRedirect } from './lib/authRedirect';
import MediaHeader from './components/MediaHeader';
import MediaFooter from './components/MediaFooter';

import './styles/media.css';

import MediaHome from './pages/MediaHome';
import { useAnalytics } from './hooks/useAnalytics';

const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const ArticlePage = lazy(() => import('./pages/ArticlePage'));

const Boutique = lazy(() => import('./pages/Boutique'));
const Plateformes = lazy(() => import('./pages/Plateformes'));
const Landing = lazy(() => import('./pages/Landing'));
const TestPggi = lazy(() => import('./pages/TestPggi'));
const AccountV2 = lazy(() => import('./pages/AccountV2'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Reader = lazy(() => import('./pages/Reader'));
const FAQ = lazy(() => import('./pages/FAQ'));
const Contact = lazy(() => import('./pages/Contact'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Cookies = lazy(() => import('./pages/Cookies'));
const Terms = lazy(() => import('./pages/Terms'));
const Legal = lazy(() => import('./pages/Legal'));
const NotFound = lazy(() => import('./pages/NotFound'));
const AdminPggi = lazy(() => import('./pages/AdminPggi'));
const AdminArticles = lazy(() => import('./pages/AdminArticles'));
const AdminGuard = lazy(() => import('./components/AdminGuard'));
const LiberteFinanciereOffer = lazy(() => import('./pages/LiberteFinanciereOffer'));

class AppErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        console.error('[AppErrorBoundary]', error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#111' }}>
                    <h1 style={{ fontSize: 22, marginBottom: 8 }}>Une erreur est survenue</h1>
                    <p style={{ color: '#5A5A5A', fontSize: 14, maxWidth: 420, marginBottom: 20 }}>
                        Impossible d’afficher cette page pour le moment. Essayez de recharger ou de revenir à l’accueil.
                    </p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                            type="button"
                            onClick={() => window.location.reload()}
                            style={{ padding: '10px 18px', borderRadius: 8, border: 'none', background: '#1877F2', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                        >
                            Recharger la page
                        </button>
                        <a
                            href="/"
                            style={{ padding: '10px 18px', borderRadius: 8, border: '1px solid #D1D5DB', color: '#111', textDecoration: 'none', fontWeight: 600 }}
                        >
                            Retour à l’accueil
                        </a>
                    </div>
                </div>
            );
        }
        return this.props.children;
    }
}

function RouteLoader() {
    return (
        <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5A5A5A', fontSize: 14 }}>
            Chargement...
        </div>
    );
}

function AuthRedirectHandler() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        if (user && location.pathname !== '/reset-password') {
            const hasPending = (() => {
                try {
                    return Boolean(localStorage.getItem('auth_redirect'));
                } catch {
                    return false;
                }
            })();
            if (hasPending) {
                const redirectUrl = consumePostAuthRedirect('/account');
                if (location.pathname !== redirectUrl) {
                    navigate(redirectUrl, { replace: true });
                }
            }
        }
    }, [user, navigate, location.pathname]);

    return null;
}

function OAuthErrorHandler() {
    const navigate = useNavigate();
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
        const description = params.get('error_description') || hash.get('error_description');
        if (!description) return;
        window.history.replaceState(null, '', window.location.pathname);
        navigate('/login', {
            replace: true,
            state: { oauthError: `La connexion Google a échoué : ${description.replace(/\+/g, ' ')}` },
        });
    }, [navigate]);
    return null;
}

function AnalyticsTracker() {
    useAnalytics();
    return null;
}

function ScrollToTop() {
    const { pathname } = useLocation();
    useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
    return null;
}

const PAGE_META = {
    '/': {
        title: 'BoomBooks | Média Business, Bâtisseurs, Histoire & Méthode PGGI',
        desc: 'Le média économique et financier de référence pour l’Afrique francophone : Bâtisseurs, Histoire, investissement BRVM, Test PGGI gratuit et Boutique.',
    },
    '/batisseurs': {
        title: 'Bâtisseurs · BoomBooks',
        desc: 'Entrepreneurs, investisseurs, stratégies de création de richesse, BRVM et secteurs d’avenir selon BoomBooks.',
    },
    '/histoire': {
        title: 'Histoire · BoomBooks',
        desc: 'Empires économiques, institutions financières africaines et grandes leçons de richesse à travers l’histoire.',
    },
    '/livres': {
        title: 'Livres & Résumés · BoomBooks',
        desc: 'Résumés et leçons essentielles des livres incontournables sur la finance personnelle, la discipline et la réussite selon BoomBooks.',
    },
    '/boutique': {
        title: 'Boutique & Services · BoomBooks',
        desc: 'Découvrez nos livres phares, le Guide complet BRVM, la formation vidéo et Le Cabinet BoomBooks, avec accès direct vers boombooks.shop.',
    },
    '/plateformes': {
        title: 'Plateformes & Contact · BoomBooks',
        desc: 'Retrouvez BoomBooks sur boombooks.shop, WhatsApp, TikTok, Facebook ou contactez directement notre rédaction.',
    },
    '/methode-pggi': {
        title: 'La Méthode PGGI & Test gratuit · BoomBooks',
        desc: 'Découvrez la Méthode PGGI (Penser, Gagner, Gérer, Investir) et faites votre test gratuit en 7 questions.',
    },
    '/test-pggi': {
        title: 'Test PGGI gratuit · BoomBooks',
        desc: 'Répondez à 7 questions pour découvrir votre étape actuelle dans la Méthode PGGI (Penser, Gagner, Gérer, Investir).',
    },
    '/account': {
        title: 'Mon compte · BoomBooks',
        desc: 'Consultez votre résultat PGGI, reprenez votre lecture en cours et accédez à votre bibliothèque BoomBooks.',
    },
    '/login': { title: 'Se connecter · BoomBooks', desc: 'Connectez-vous à votre compte BoomBooks.' },
    '/register': { title: 'Créer un compte · BoomBooks', desc: 'Créez votre compte BoomBooks gratuitement.' },
    '/faq': { title: 'FAQ - Questions fréquentes · BoomBooks', desc: 'Questions fréquentes BoomBooks.' },
    '/contact': { title: 'Nous contacter · BoomBooks', desc: 'Contactez l’équipe BoomBooks.' },
};

function PageSEO() {
    const { pathname } = useLocation();
    useEffect(() => {
        const fullUrl = `https://www.boombooks.online${pathname === '/' ? '' : pathname}`;

        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.rel = 'canonical';
            document.head.appendChild(canonical);
        }
        canonical.href = fullUrl;

        // ArticlePage gère son propre title et sa propre description dynamiquement
        if (pathname.startsWith('/article/')) return;

        const meta = PAGE_META[pathname] || PAGE_META['/'];
        document.title = meta.title;

        let el = document.querySelector('meta[name="description"]');
        if (!el) {
            el = document.createElement('meta');
            el.name = 'description';
            document.head.appendChild(el);
        }
        el.content = meta.desc;
    }, [pathname]);
    return null;
}

function MediaLayout() {
    return (
        <div className="bbm-shell">
            <MediaHeader />
            <main className="bbm-main">
                <Outlet />
            </main>
            <MediaFooter />
        </div>
    );
}

export default function App() {
    return (
        <CurrencyProvider>
            <AuthProvider>
                <FavoritesProvider>
                    <BrowserRouter>
                        <AuthRedirectHandler />
                        <OAuthErrorHandler />
                        <AnalyticsTracker />
                        <ScrollToTop />
                        <PageSEO />
                        <AppErrorBoundary>
                        <Suspense fallback={<RouteLoader />}>
                        <Routes>
                            {/* ── Pages Média BoomBooks (Style Forbes : Noir / Rouge / Blanc) ── */}
                            <Route element={<MediaLayout />}>
                                <Route path="/" element={<MediaHome />} />
                                <Route path="/batisseurs" element={<CategoryPage category="batisseurs" />} />
                                <Route path="/histoire" element={<CategoryPage category="histoire" />} />
                                <Route path="/livres" element={<CategoryPage category="livres" />} />
                                <Route path="/article/:slug" element={<ArticlePage />} />
                                <Route path="/boutique" element={<Boutique />} />
                                <Route path="/plateformes" element={<Plateformes />} />

                                <Route path="/faq" element={<FAQ />} />
                                <Route path="/contact" element={<Contact />} />
                                <Route path="/privacy" element={<Privacy />} />
                                <Route path="/cookies" element={<Cookies />} />
                                <Route path="/terms" element={<Terms />} />
                                <Route path="/legal" element={<Legal />} />
                                <Route path="*" element={<NotFound />} />
                            </Route>

                            {/* ── Page Test PGGI conservée telle quelle ── */}
                            <Route path="/test-pggi" element={<TestPggi />} />
                            <Route path="/test-pggi/:stage" element={<TestPggi />} />

                            {/* ── Page de présentation de la Méthode & du Test PGGI ── */}
                            <Route path="/methode-pggi" element={<Landing />} />
                            <Route path="/ancien-accueil" element={<Landing />} />
                            <Route path="/liberte-financiere" element={<LiberteFinanciereOffer />} />
                            <Route path="/en-route-vers-la-liberte-financiere" element={<LiberteFinanciereOffer />} />
                            <Route path="/account" element={<AccountV2 />} />
                            <Route path="/read/:bookId" element={<Reader />} />

                            <Route path="/admin" element={<AdminGuard><AdminPggi /></AdminGuard>} />
                            <Route path="/admin/pggi" element={<AdminGuard><AdminPggi /></AdminGuard>} />
                            <Route path="/admin/articles" element={<AdminGuard><AdminArticles key="articles" initialView="list" /></AdminGuard>} />
                            <Route path="/admin/stats" element={<AdminGuard><AdminArticles key="stats" initialView="stats" /></AdminGuard>} />

                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/forgot-password" element={<ForgotPassword />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                        </Routes>
                        </Suspense>
                        </AppErrorBoundary>
                    </BrowserRouter>
                </FavoritesProvider>
            </AuthProvider>
        </CurrencyProvider>
    );
}
