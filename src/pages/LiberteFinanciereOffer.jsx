import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { WHATSAPP_COMMUNITY_URL } from '../lib/landingContent';
import './LiberteFinanciereOffer.css';

const SHOP_BOOK_URL = 'https://boombooks.shop/book/en-route-vers-la-liberte-financiere-boombooks?utm_source=online&utm_medium=tunnel&utm_campaign=500_idees_oto';

export default function LiberteFinanciereOffer() {
    const [declined, setDeclined] = useState(false);

    useEffect(() => {
        document.title = 'Attends ! Ton livre gratuit arrive… | BoomBooks';
        window.scrollTo(0, 0);
    }, []);

    const handleAccept = () => {
        try {
            sessionStorage.setItem('bb_oto_accepted', 'true');
        } catch {}
        // Laisse le navigateur naviguer vers le lien de la boutique
    };

    const handleDecline = () => {
        try {
            sessionStorage.setItem('bb_oto_declined', 'true');
            // Log analytics simple dans la table page_views ou session
            const sid = sessionStorage.getItem('bb_session_id');
            if (sid) {
                supabase
                    .from('page_views')
                    .insert({
                        path: '/liberte-financiere#declined',
                        session_id: sid,
                        traffic_source: 'tunnel_decline',
                        duration_seconds: 0,
                    })
                    .then(() => {})
                    .catch(() => {});
            }
        } catch {}
        setDeclined(true);
    };

    return (
        <div className="oto-page-root">
            {/* ── 1. Barre de progression supérieure ── */}
            <header className="oto-progress-bar-wrap">
                <div className="oto-progress-inner">
                    <div className="oto-progress-status">
                        <span className="oto-status-badge">
                            <span className="material-symbols-outlined" style={{ fontSize: 16 }}>check_circle</span>
                            Étape 1/2 validée
                        </span>
                        <span style={{ color: '#94a3b8', fontSize: 12 }}>
                            Offre spéciale unique avant d’accéder à ton livre
                        </span>
                    </div>
                    <div className="oto-progress-track">
                        <div className="oto-progress-fill" />
                    </div>
                </div>
            </header>

            <main className="oto-main-container">
                {/* ── 1. Rassurer : « Ton livre arrive. » ── */}
                <section className="oto-reassure-box">
                    <div className="oto-reassure-icon">
                        <span className="material-symbols-outlined" style={{ fontSize: 24 }}>mark_email_read</span>
                    </div>
                    <div className="oto-reassure-text">
                        <h2>Ton livre gratuit « 500 Idées de business à lancer » arrive !</h2>
                        <p>
                            Ta demande est bien enregistrée. Ton guide est en cours d’acheminement vers ta boîte mail et ton WhatsApp.
                        </p>
                        <span className="oto-attention-alert">
                            ⚠️ Pendant qu’il se charge, prends 60 secondes pour lire ceci :
                        </span>
                    </div>
                </section>

                {/* ── 2. Toucher le problème : « Avec quel argent tu vas lancer ? » ── */}
                <section className="oto-hook-section">
                    <span className="oto-hook-eyebrow">Le piège de 95 % des futurs entrepreneurs</span>
                    <h1 className="oto-hook-title">
                        Tu as maintenant 500 idées de business.<br />
                        Mais une question honnête : <span className="highlight">avec quel argent vas-tu les lancer ?</span>
                    </h1>
                    <p className="oto-hook-subtitle">
                        Avoir de bonnes idées, c’est bien. Mais la vérité terrain est cruelle : chaque jour, des centaines de personnes téléchargent des listes d’idées… et ne lancent jamais rien. Pas par manque d’envie, mais parce qu’au moment d’acheter le premier stock ou le premier outil, <strong>le compte est à zéro</strong>.
                    </p>
                </section>

                {/* ── 3. La vérité dure : l’idée n’est pas le problème, c’est l’argent qui fuit ── */}
                <section className="oto-truth-card">
                    <div className="oto-truth-head">
                        <span className="material-symbols-outlined" style={{ fontSize: 20 }}>warning</span>
                        <span>La vérité dure que personne n’ose te dire</span>
                    </div>
                    <p>
                        Tu penses peut-être qu’il te faut un investisseur miracle, un prêt à la banque ou attendre une rentrée d’argent providentielle.
                    </p>
                    <p>
                        <strong>C’est une illusion.</strong> Tant que l’argent que tu gagnes aujourd’hui s’évapore avant le 15 du mois, même la meilleure idée de business du monde ne pourra pas te sauver.
                    </p>
                    <div className="oto-truth-quote">
                        « Le tout premier capital d’un entrepreneur en Afrique ne vient pas de l’extérieur. Il vient de l’argent que tu arrêtes de perdre chaque mois. »
                    </div>
                </section>

                {/* ── 4. La solution : le livre avec 3 bénéfices pour un futur entrepreneur ── */}
                <section className="oto-solution-card">
                    <div className="oto-book-hero">
                        <div className="oto-book-visual">
                            <img
                                src="/images/landing/livre-liberte-financiere.webp"
                                alt="Livre En route vers la liberté financière"
                                loading="eager"
                            />
                        </div>
                        <div className="oto-book-intro">
                            <span className="oto-book-tag">Le guide terrain BoomBooks</span>
                            <h2 className="oto-book-title">En route vers la liberté financière</h2>
                            <p className="oto-book-desc">
                                Le manuel simple et pratique pour reprendre le contrôle de tes finances, stopper les fuites invisibles et constituer ton capital de lancement.
                            </p>
                        </div>
                    </div>

                    <div className="oto-benefits-wrap">
                        <div className="oto-benefits-head">Ce que ce livre va concrètement changer pour ton projet :</div>

                        {/* Bénéfice 1 */}
                        <div className="oto-benefit-item">
                            <div className="oto-benefit-icon stop">
                                <span className="material-symbols-outlined">block</span>
                            </div>
                            <div className="oto-benefit-content">
                                <h4>1. Stopper l’hémorragie financière pour financer ton lancement</h4>
                                <p>
                                    Découvre comment repérer les fuites invisibles du quotidien et dégage chaque mois entre <strong>30 000 et 100 000 FCFA</strong> sans te priver de l’essentiel. C’est exactement ton budget de démarrage.
                                </p>
                            </div>
                        </div>

                        {/* Bénéfice 2 */}
                        <div className="oto-benefit-item">
                            <div className="oto-benefit-icon shield">
                                <span className="material-symbols-outlined">security</span>
                            </div>
                            <div className="oto-benefit-content">
                                <h4>2. Construire ton fonds de sécurité d’entrepreneur</h4>
                                <p>
                                    Ne lance jamais un business en comptant sur lui pour payer ton loyer le mois prochain. Bâtis un coussin financier qui te permet d’entreprendre avec calme, sans panique ni dettes étouffantes.
                                </p>
                            </div>
                        </div>

                        {/* Bénéfice 3 */}
                        <div className="oto-benefit-item">
                            <div className="oto-benefit-icon accounts">
                                <span className="material-symbols-outlined">account_balance_wallet</span>
                            </div>
                            <div className="oto-benefit-content">
                                <h4>3. La règle des 3 comptes : ne plus mélanger ta poche et le business</h4>
                                <p>
                                    L’erreur fatale qui détruit 9 micro-entreprises sur 10 : piocher dans la caisse du commerce pour des dépenses personnelles. Apprends la structure financière saine pour faire grandir ton activité.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* ── 5. L’offre : 655 FCFA avec un bouton ── */}
                    <div className="oto-offer-box">
                        <span className="oto-offer-badge">Offre spéciale réservée à cette page</span>

                        <div className="oto-price-row">
                            <span className="oto-price-old">3 000 FCFA</span>
                            <span className="oto-price-current">655</span>
                            <span className="oto-price-unit">FCFA</span>
                        </div>

                        <p className="oto-offer-note">
                            Moins cher qu’un plat au restaurant ou une course en taxi. Un investissement dérisoire pour éviter de gaspiller des mois d’efforts sur ton futur business.
                        </p>

                        <a
                            href={SHOP_BOOK_URL}
                            onClick={handleAccept}
                            className="oto-cta-button"
                        >
                            <span className="oto-cta-main-text">
                                <span className="material-symbols-outlined" style={{ fontSize: 24 }}>shopping_bag</span>
                                OUI, JE VEUX LE LIVRE À 655 FCFA
                            </span>
                            <span className="oto-cta-sub-text">
                                Accès numérique immédiat · Lisible sur téléphone, tablette et ordinateur
                            </span>
                        </a>

                        <div className="oto-guarantee-row">
                            <span className="oto-guarantee-item">
                                <span className="material-symbols-outlined" style={{ fontSize: 16, color: '#4ade80' }}>verified</span>
                                Paiement sécurisé (Mobile Money & Carte)
                            </span>
                            <span className="oto-guarantee-item">
                                <span className="material-symbols-outlined" style={{ fontSize: 16, color: '#38bdf8' }}>bolt</span>
                                Lecture instantanée
                            </span>
                        </div>
                    </div>

                    {/* ── 6. La sortie : « Non merci, je veux seulement mon livre gratuit. » ── */}
                    <div className="oto-decline-section">
                        {!declined ? (
                            <button
                                type="button"
                                className="oto-decline-btn"
                                onClick={handleDecline}
                            >
                                Non merci, je veux seulement mon livre gratuit.
                            </button>
                        ) : (
                            <div className="oto-decline-confirmed">
                                <span className="material-symbols-outlined" style={{ fontSize: 32, color: '#4ade80' }}>
                                    check_circle
                                </span>
                                <h3>C’est bien noté !</h3>
                                <p>
                                    Ton guide gratuit « 500 Idées de business à lancer » est en route. Vérifie tes e-mails et tes messages dans les prochaines minutes.
                                </p>
                                <div className="oto-back-links">
                                    <a
                                        href={WHATSAPP_COMMUNITY_URL}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="oto-link-btn oto-link-wa"
                                    >
                                        <span className="material-symbols-outlined" style={{ fontSize: 18 }}>chat</span>
                                        Rejoindre la communauté WhatsApp
                                    </a>
                                    <Link to="/" className="oto-link-btn oto-link-home">
                                        Retour à l’accueil
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            </main>

            {/* Footer discret */}
            <footer className="oto-footer">
                <p>© {new Date().getFullYear()} BoomBooks · L’antidote de l’ignorance. Tous droits réservés.</p>
                <p style={{ opacity: 0.7 }}>
                    Ce site ne fait pas de promesses de gains rapides. Toute réussite entrepreneuriale demande travail, méthode et discipline.
                </p>
            </footer>
        </div>
    );
}
