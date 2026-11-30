import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/AuthContext';
import { CurrencyProvider } from './lib/CurrencyContext';
import { FavoritesProvider } from './lib/FavoritesContext';
import { consumePostAuthRedirect } from './lib/authRedirect';
import Header from './components/Header';
import Footer from './components/Footer';

import './components/Header.css';
import './components/Footer.css';
import './components/BookCard.css';

import Landing from './pages/Landing';
import TestPggi from './pages/TestPggi';
import AccountV2 from './pages/AccountV2';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Reader from './pages/Reader';
import FAQ from './pages/FAQ';
import Contact from './pages/Contact';
import Privacy from './pages/Privacy';
import Cookies from './pages/Cookies';
import Terms from './pages/Terms';
import Legal from './pages/Legal';
import NotFound from './pages/NotFound';
import AdminPggi from './pages/AdminPggi';
import AdminGuard from './components/AdminGuard';
import LiberteFinanciereOffer from './pages/LiberteFinanciereOffer';
import { useAnalytics } from './hooks/useAnalytics';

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
        title: 'BoomBooks - Penser. Gagner. Gérer. Investir. | Méthode PGGI',
        desc: 'Découvrez la Méthode PGGI avec le test gratuit et retrouvez votre résultat et vos livres dans votre compte BoomBooks.',
        indexable: true,
    },
    '/test-pggi': {
        title: 'Test PGGI gratuit · BoomBooks',
        desc: 'Répondez à 7 questions pour découvrir votre étape actuelle dans la Méthode PGGI (Penser, Gagner, Gérer, Investir).',
        indexable: true,
    },
    '/faq': {
        title: 'FAQ - Questions fréquentes · BoomBooks',
        desc: 'Toutes les réponses aux questions fréquentes sur BoomBooks et la Méthode PGGI.',
        indexable: true,
    },
    '/contact': {
        title: 'Nous contacter · BoomBooks',
        desc: 'Contactez l’équipe BoomBooks pour toute question sur la Méthode PGGI ou nos livres.',
        indexable: true,
    },
    '/privacy': {
        title: 'Politique de confidentialité · BoomBooks',
        desc: 'Politique de confidentialité et protection des données personnelles de BoomBooks.',
        indexable: true,
    },
    '/cookies': {
        title: 'Politique des cookies · BoomBooks',
        desc: 'Informations sur l’utilisation des cookies sur BoomBooks.',
        indexable: true,
    },
    '/terms': {
        title: 'Conditions générales · BoomBooks',
        desc: 'Conditions générales d’utilisation et de vente de BoomBooks.',
        indexable: true,
    },
    '/legal': {
        title: 'Mentions légales · BoomBooks',
        desc: 'Mentions légales du site BoomBooks.',
        indexable: true,
    },
    '/liberte-financiere': {
        title: 'En route vers la liberté financière · BoomBooks',
        desc: 'Accédez au livre En route vers la liberté financière par BoomBooks.',
        indexable: false,
    },
    '/en-route-vers-la-liberte-financiere': {
        title: 'En route vers la liberté financière · BoomBooks',
        desc: 'Accédez au livre En route vers la liberté financière par BoomBooks.',
        indexable: false,
    },
    '/account': {
        title: 'Mon compte · BoomBooks',
        desc: 'Consultez votre résultat PGGI, reprenez votre lecture en cours et accédez à votre bibliothèque BoomBooks.',
        indexable: false,
    },
    '/admin': {
        title: 'Administration PGGI · BoomBooks',
        desc: 'Espace d’administration BoomBooks.',
        indexable: false,
    },
    '/admin/pggi': {
        title: 'Administration PGGI · BoomBooks',
        desc: 'Espace d’administration BoomBooks.',
        indexable: false,
    },
    '/login': { title: 'Se connecter · BoomBooks', desc: 'Connectez-vous à votre compte BoomBooks.', indexable: false },
    '/register': { title: 'Créer un compte · BoomBooks', desc: 'Créez votre compte BoomBooks gratuitement.', indexable: false },
    '/forgot-password': { title: 'Mot de passe oublié · BoomBooks', desc: 'Réinitialisez votre mot de passe BoomBooks.', indexable: false },
    '/reset-password': { title: 'Nouveau mot de passe · BoomBooks', desc: 'Définissez un nouveau mot de passe BoomBooks.', indexable: false },
};

function PageSEO() {
    const { pathname } = useLocation();
    useEffect(() => {
        const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
        const isPggiStage = cleanPath.startsWith('/test-pggi/');
        const isReader = cleanPath.startsWith('/read/');

        let meta = PAGE_META[cleanPath];
        let canonicalPath = cleanPath;

        if (!meta && isPggiStage) {
            meta = PAGE_META['/test-pggi'];
            canonicalPath = '/test-pggi';
        } else if (!meta && isReader) {
            meta = { title: 'Lecture · BoomBooks', desc: 'Lecteur BoomBooks.', indexable: false };
            canonicalPath = null;
        } else if (!meta) {
            meta = { title: 'Page introuvable · BoomBooks', desc: 'Cette page n’existe plus sur BoomBooks.', indexable: false };
            canonicalPath = null;
        }

        document.title = meta.title;

        let el = document.querySelector('meta[name="description"]');
        if (!el) {
            el = document.createElement('meta');
            el.name = 'description';
            document.head.appendChild(el);
        }
        el.content = meta.desc;

        let robots = document.querySelector('meta[name="robots"]');
        if (!robots) {
            robots = document.createElement('meta');
            robots.name = 'robots';
            document.head.appendChild(robots);
        }
        robots.content = meta.indexable ? 'index, follow' : 'noindex, nofollow';

        let canonical = document.querySelector('link[rel="canonical"]');
        if (meta.indexable && canonicalPath) {
            const fullUrl = `https://www.boombooks.online${canonicalPath === '/' ? '/' : canonicalPath}`;
            if (!canonical) {
                canonical = document.createElement('link');
                canonical.rel = 'canonical';
                document.head.appendChild(canonical);
            }
            canonical.href = fullUrl;
        } else if (canonical) {
            canonical.remove();
        }
    }, [pathname]);
    return null;
}

function SimpleLayout() {
    return (
        <>
            <Header />
            <Outlet />
            <Footer />
        </>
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
                        <Routes>
                            <Route path="/" element={<Landing />} />
                            <Route path="/test-pggi" element={<TestPggi />} />
                            <Route path="/test-pggi/:stage" element={<TestPggi />} />
                            <Route path="/liberte-financiere" element={<LiberteFinanciereOffer />} />
                            <Route path="/en-route-vers-la-liberte-financiere" element={<LiberteFinanciereOffer />} />
                            <Route path="/account" element={<AccountV2 />} />
                            <Route path="/read/:bookId" element={<Reader />} />

                            <Route path="/admin" element={<AdminGuard><AdminPggi /></AdminGuard>} />
                            <Route path="/admin/pggi" element={<AdminGuard><AdminPggi /></AdminGuard>} />

                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/forgot-password" element={<ForgotPassword />} />
                            <Route path="/reset-password" element={<ResetPassword />} />

                            <Route element={<SimpleLayout />}>
                                <Route path="/faq" element={<FAQ />} />
                                <Route path="/contact" element={<Contact />} />
                                <Route path="/privacy" element={<Privacy />} />
                                <Route path="/cookies" element={<Cookies />} />
                                <Route path="/terms" element={<Terms />} />
                                <Route path="/legal" element={<Legal />} />
                                <Route path="*" element={<NotFound />} />
                            </Route>
                        </Routes>
                    </BrowserRouter>
                </FavoritesProvider>
            </AuthProvider>
        </CurrencyProvider>
    );
}
