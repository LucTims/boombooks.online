import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { WHATSAPP_COMMUNITY_URL } from '../lib/landingContent';
import './LiberteFinanciereOffer.css';

const SHOP_BOOK_URL =
    'https://boombooks.shop/book/en-route-vers-la-liberte-financiere-boombooks?utm_source=online&utm_medium=tunnel&utm_campaign=500_idees_oto';

function CheckSvg({ size = 14 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <polyline points="20 6 9 17 4 12" />
        </svg>
    );
}

const HARD_TRUTHS = [
    {
        image: '/images/tunnel/truth-01-leaks.jpg',
        alt: 'Jeune professionnel africain vérifiant ses dépenses sur son téléphone',
        title: 'Le 15 du mois',
        tag: 'Fuites invisibles',
        lead: 'L’argent que tu gagnes aujourd’hui ',
        accent: 'disparaît sans laisser de trace.',
        tail: ' Sans épargne réelle, la meilleure idée reste bloquée dans un cahier.',
    },
    {
        image: '/images/tunnel/truth-02-capital.jpg',
        alt: 'Entrepreneure africaine organisant son plan financier au bureau',
        title: 'Le faux capital',
        tag: 'Illusion',
        lead: 'Attendre un prêt ou un investisseur te paralyse. ',
        accent: 'Ton premier capital est déjà dans tes mains :',
        tail: ' c’est l’argent que tu arrêtes de gaspiller chaque mois.',
    },
    {
        image: '/images/tunnel/truth-03-business.jpg',
        alt: 'Entrepreneur africain gérant sa boutique moderne avec une tablette',
        title: 'La caisse unique',
        tag: 'Piège n°1',
        lead: 'Mélanger ta poche personnelle et ton activité ',
        accent: 'détruit la majorité des jeunes business.',
        tail: ' Sans règles financières avant le jour 1, le projet s’effondre vite.',
    },
];

const SOLUTION_CARDS = [
    {
        step: 'Bénéfice 01',
        title: 'Stopper les fuites d’argent',
        before: 'Repère exactement où part chaque franc et ',
        bold: 'dégage ton premier capital de démarrage',
        after: ' sur tes revenus actuels, sans emprunter à personne.',
        image: '/images/pggi/pggi-03-gerer.jpg',
        alt: 'Couple africain suivant son budget sur smartphone',
    },
    {
        step: 'Bénéfice 02',
        title: 'Bâtir ton fonds de sécurité',
        before: 'Ne lance jamais un projet le ventre vide : crée un ',
        bold: 'coussin qui protège ton loyer et ta famille',
        after: ' pendant que ton activité démarre.',
        image: '/images/pggi/pggi-02-gagner.jpg',
        alt: 'Entrepreneur africain travaillant sereinement sur ordinateur',
    },
    {
        step: 'Bénéfice 03',
        title: 'Séparer ta poche du business',
        before: 'Applique la ',
        bold: 'méthode simple des 3 comptes',
        after: ' pour ne plus jamais piocher dans la caisse de ton futur commerce.',
        image: '/images/pggi/pggi-04-investir.jpg',
        alt: 'Dirigeant africain consultant la croissance de son capital sur tablette',
    },
    {
        step: 'Et dès ce soir ?',
        title: 'Passer de l’idée à l’action',
        before: 'Combine tes ',
        bold: '500 idées de business',
        after: ' avec une vraie discipline de trésorerie pour lancer sur des bases solides.',
        image: '/images/login-cover.png',
        alt: 'Lectrice africaine lisant un livre numérique chez elle',
    },
];

const FAQ_ITEMS = [
    {
        q: 'Est-ce que je reçois quand même mon livre gratuit « 500 Idées de business » ?',
        a: 'Oui, bien sûr. Ton guide gratuit est déjà en cours d’acheminement. Cette page est simplement une proposition complémentaire : libre à toi de la prendre ou de cliquer sur « Non merci » en dessous.',
    },
    {
        q: 'Comment vais-je recevoir « En route vers la liberté financière » après paiement ?',
        a: 'L’accès est immédiat. Dès que ton règlement de 655 FCFA est validé sur la boutique BoomBooks, le livre numérique est débloqué instantanément dans ton espace et lisible sur ton téléphone ou ton ordinateur.',
    },
    {
        q: 'Quels moyens de paiement sont acceptés ?',
        a: 'Tu peux régler facilement par Mobile Money (Orange Money, MTN MoMo, Wave, Moov Money selon ton pays) ou par carte bancaire.',
    },
    {
        q: 'Je n’ai pas encore lancé de business, est-ce que ce livre est pour moi ?',
        a: 'C’est justement le meilleur moment pour le lire. Mettre de l’ordre dans ton budget avant de lancer t’évite de brûler tes économies ou de bloquer ton projet faute de trésorerie.',
    },
    {
        q: 'Pourquoi ce livre ne coûte que 655 FCFA ?',
        a: 'La mission de BoomBooks est de rendre l’éducation financière accessible au plus grand nombre en Afrique francophone. 655 FCFA, c’est moins qu’un repas rapide, pour une méthode que tu utiliseras toute ta vie.',
    },
];

export default function LiberteFinanciereOffer() {
    const [declined, setDeclined] = useState(false);
    const [openFaq, setOpenFaq] = useState(0);

    useEffect(() => {
        document.title = 'Ton livre arrive · En route vers la liberté financière | BoomBooks';
        window.scrollTo(0, 0);
    }, []);

    const handleAccept = () => {
        try {
            sessionStorage.setItem('bb_oto_accepted', 'true');
            const sid = sessionStorage.getItem('bb_session_id');
            if (sid) {
                supabase
                    .from('page_views')
                    .insert({
                        path: '/liberte-financiere#accepted',
                        session_id: sid,
                        traffic_source: 'tunnel_accept',
                        duration_seconds: 0,
                    })
                    .then(() => {})
                    .catch(() => {});
            }
        } catch {
            /* ignore */
        }
    };

    const handleDecline = () => {
        try {
            sessionStorage.setItem('bb_oto_declined', 'true');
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
        } catch {
            /* ignore */
        }
        setDeclined(true);
    };

    return (
        <div className="lf-page">
            {/* ── Barre de navigation sticky ultra-épurée ── */}
            <header className="lf-nav">
                <div className="lf-nav-inner">
                    <Link to="/" className="lf-brand">
                        BoomBooks<span className="lf-dot">.</span>
                    </Link>

                    <nav className="lf-nav-links" aria-label="Sections de la page">
                        <a href="#verite">La vérité</a>
                        <a href="#solution">Les 3 bénéfices</a>
                        <a href="#offre">L’offre 655 FCFA</a>
                        <a href="#faq">FAQ</a>
                    </nav>

                    <a href="#offre" className="lf-nav-cta">
                        Obtenir le livre
                        <span aria-hidden="true">→</span>
                    </a>
                </div>
            </header>

            <main>
                {/* ── HERO : 1. Rassurer + 2. Toucher le problème + Grand Visuel Photo/Livre ── */}
                <section className="lf-hero">
                    <div className="lf-container">
                        <div className="lf-hero-top-pills">
                            {/* Étape 1 : Rassurer */}
                            <div className="lf-reassure-pill" role="status">
                                <span className="lf-reassure-check" aria-hidden="true">
                                    <CheckSvg size={13} />
                                </span>
                                <span>
                                    Ton livre gratuit « 500 Idées de business » arrive.
                                </span>
                                <span className="lf-reassure-sub">
                                    · Lis ceci pendant l’envoi
                                </span>
                            </div>

                            {/* Preuve lecteurs (avatars chevauchés) */}
                            <div className="lf-proof-row">
                                <div className="lf-avatars" aria-hidden="true">
                                    <img src="/images/landing/hero-homme.webp" alt="" />
                                    <img src="/images/landing/hero-femme.webp" alt="" />
                                    <img src="/images/pggi/pggi-01-penser.jpg" alt="" />
                                    <img src="/images/pggi/pggi-02-gagner.jpg" alt="" />
                                </div>
                                <span>
                                    4.9 <span className="lf-proof-star">★</span>{' '}
                                    <span className="lf-proof-muted">sur BoomBooks Afrique</span>
                                </span>
                            </div>
                        </div>

                        {/* Étape 2 : Toucher le problème */}
                        <h1 className="lf-h1">
                            Tu as 500 idées de business.
                            <br />
                            Avec <span className="lf-accent">quel argent</span> vas&#8209;tu{' '}
                            <span className="lf-accent">lancer ?</span>
                        </h1>

                        <p className="lf-hero-subtitle">
                            L’idée n’a jamais été le problème. Ce qui bloque la majorité des futurs entrepreneurs,
                            c’est <strong>l’argent qui fuit chaque mois</strong> avant même d’avoir réuni leur{' '}
                            <strong>premier capital</strong>.
                        </p>

                        {/* Grand Visuel 16:9 éditorial (remplace la vidéo par des images studio) */}
                        <div className="lf-hero-stage">
                            <div className="lf-stage-photo">
                                <img
                                    src="/images/landing/mission-lecture.webp"
                                    alt="Jeunes entrepreneurs africains préparant leur budget avec BoomBooks"
                                />
                                <div className="lf-stage-caption">
                                    <span className="lf-stage-caption-dot" aria-hidden="true" />
                                    <p>
                                        <strong>Avant de choisir ton business :</strong> apprends à garder l’argent que
                                        tu gagnes déjà pour financer ton lancement.
                                    </p>
                                </div>
                            </div>

                            <div className="lf-stage-book-panel">
                                <span className="lf-stage-book-tag">Guide pratique · BoomBooks</span>
                                <img
                                    src="/images/landing/livre-liberte-financiere.webp"
                                    alt="Couverture du livre En route vers la liberté financière"
                                    className="lf-stage-book-cover"
                                />
                                <div className="lf-stage-book-meta">
                                    <h3>En route vers la liberté financière</h3>
                                    <p>Format numérique · Lecture immédiate · 655 FCFA</p>
                                </div>
                                <a href="#offre" className="lf-stage-cta">
                                    Découvrir l’offre à 655 FCFA
                                    <span aria-hidden="true">→</span>
                                </a>
                            </div>
                        </div>

                        {/* Bandeau de confiance monochrome */}
                        <div className="lf-trust-strip" aria-label="Moyens d’accès et paiement">
                            <div className="lf-trust-items">
                                <span>Orange Money</span>
                                <span>MTN MoMo</span>
                                <span>Wave</span>
                                <span>Moov Money</span>
                                <span>Carte Bancaire</span>
                                <span>Accès Immédiat</span>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ── SECTION 2 : LA VÉRITÉ DURE (3 cartes photos verticales éditoriales) ── */}
                <section id="verite" className="lf-section">
                    <div className="lf-container">
                        <div className="lf-section-head">
                            <span className="lf-eyebrow">LA VÉRITÉ DURE</span>
                            <h2 className="lf-h2">
                                L’idée n’est pas le problème<span className="lf-dot">.</span>
                            </h2>
                            <p className="lf-lead">
                                Chaque jour, des milliers de personnes téléchargent des idées de business… et ne lancent
                                jamais rien. <strong>Voici pourquoi l’argent fuit avant le départ.</strong>
                            </p>
                        </div>

                        <div className="lf-truth-grid">
                            {HARD_TRUTHS.map((item) => (
                                <article key={item.title} className="lf-truth-card">
                                    <div className="lf-truth-media">
                                        <img src={item.image} alt={item.alt} loading="lazy" />
                                    </div>
                                    <div className="lf-truth-body">
                                        <div className="lf-truth-top">
                                            <h3>{item.title}</h3>
                                            <span className="lf-truth-tag">{item.tag}</span>
                                        </div>
                                        <p>
                                            {item.lead}
                                            <strong>{item.accent}</strong>
                                            {item.tail}
                                        </p>
                                    </div>
                                </article>
                            ))}
                        </div>

                        <div className="lf-truth-banner">
                            <p>
                                Le premier capital d’un entrepreneur en Afrique ne vient ni d’une banque ni d’un miracle :{' '}
                                <span className="lf-accent">
                                    il vient de l’argent que tu arrêtes de laisser fuir chaque mois.
                                </span>
                            </p>
                        </div>
                    </div>
                </section>

                {/* ── SECTION 3 : LA SOLUTION — 3 BÉNÉFICES + PASSAGE À L’ACTION (Grille 2×2) ── */}
                <section id="solution" className="lf-section" style={{ paddingTop: 24 }}>
                    <div className="lf-container">
                        <div className="lf-section-head">
                            <span className="lf-eyebrow">LA SOLUTION</span>
                            <h2 className="lf-h2">
                                Ce que ce livre change pour toi<span className="lf-dot">.</span>
                            </h2>
                            <p className="lf-lead">
                                <strong>En route vers la liberté financière</strong> te donne une méthode simple, claire
                                et concrète pour reprendre la main sur ton budget avant de te lancer.
                            </p>
                        </div>

                        <div className="lf-process-grid">
                            {SOLUTION_CARDS.map((card) => (
                                <article key={card.step} className="lf-process-card">
                                    <div>
                                        <div className="lf-process-step">{card.step}</div>
                                        <h3>{card.title}</h3>
                                        <p>
                                            {card.before}
                                            <strong>{card.bold}</strong>
                                            {card.after}
                                        </p>
                                    </div>
                                    <div className="lf-process-visual">
                                        <img src={card.image} alt={card.alt} loading="lazy" />
                                    </div>
                                </article>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ── SECTION 4 : L’OFFRE 655 FCFA + SORTIE « NON MERCI » ── */}
                <section id="offre" className="lf-offer-section">
                    <div className="lf-container">
                        <div className="lf-offer-card">
                            <div className="lf-offer-head">
                                <span className="lf-eyebrow">L’OFFRE SPÉCIALE</span>
                                <h2 className="lf-h2">
                                    Passe à l’action dès aujourd’hui<span className="lf-dot">.</span>
                                </h2>
                                <p className="lf-lead">
                                    Obtiens ton exemplaire numérique de <strong>En route vers la liberté financière</strong>{' '}
                                    avant d’ouvrir ton guide des 500 idées.
                                </p>
                            </div>

                            <div className="lf-offer-grid">
                                <div className="lf-offer-book-box">
                                    <img
                                        src="/images/landing/livre-liberte-financiere.webp"
                                        alt="En route vers la liberté financière — BoomBooks"
                                        loading="lazy"
                                    />
                                    <span className="lf-offer-book-caption">
                                        Format PDF · Lecture sur téléphone et ordinateur
                                    </span>
                                </div>

                                <div className="lf-offer-details">
                                    <ul className="lf-checklist">
                                        <li>
                                            <span className="lf-check-ico" aria-hidden="true">
                                                <CheckSvg size={13} />
                                            </span>
                                            <span>
                                                <strong>Le livre complet</strong> pour stopper les fuites d’argent et
                                                constituer ton capital de départ.
                                            </span>
                                        </li>
                                        <li>
                                            <span className="lf-check-ico" aria-hidden="true">
                                                <CheckSvg size={13} />
                                            </span>
                                            <span>
                                                <strong>Adapté aux réalités en FCFA</strong> : salaire, petites rentrées,
                                                imprévus familiaux et fonds d’urgence.
                                            </span>
                                        </li>
                                        <li>
                                            <span className="lf-check-ico" aria-hidden="true">
                                                <CheckSvg size={13} />
                                            </span>
                                            <span>
                                                <strong>La règle des 3 comptes</strong> pour ne jamais mélanger ton argent
                                                personnel et celui de ton futur business.
                                            </span>
                                        </li>
                                        <li>
                                            <span className="lf-check-ico" aria-hidden="true">
                                                <CheckSvg size={13} />
                                            </span>
                                            <span>
                                                <strong>Accès immédiat</strong> dès validation du paiement sur BoomBooks.
                                            </span>
                                        </li>
                                    </ul>

                                    <div className="lf-price-block">
                                        <div className="lf-price-left">
                                            <span className="lf-price-old">3 000 FCFA</span>
                                            <span className="lf-price-now">655 FCFA</span>
                                        </div>
                                        <span className="lf-price-badge">Offre spéciale</span>
                                    </div>

                                    <a
                                        href={SHOP_BOOK_URL}
                                        onClick={handleAccept}
                                        className="lf-primary-cta"
                                    >
                                        <span>Oui, je veux le livre à 655 FCFA</span>
                                        <span aria-hidden="true">→</span>
                                    </a>

                                    <p className="lf-pay-note">
                                        Paiement sécurisé · Orange Money, MTN MoMo, Wave, Moov & Carte bancaire
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Étape 6 : La sortie */}
                        <div className="lf-decline-wrap">
                            {!declined ? (
                                <button
                                    type="button"
                                    className="lf-decline-btn"
                                    onClick={handleDecline}
                                >
                                    Non merci, je veux seulement mon livre gratuit.
                                </button>
                            ) : (
                                <div className="lf-decline-box" role="status">
                                    <span
                                        className="lf-reassure-check"
                                        style={{ width: 38, height: 38, margin: '0 auto 6px auto' }}
                                        aria-hidden="true"
                                    >
                                        <CheckSvg size={20} />
                                    </span>
                                    <h3>C’est bien noté !</h3>
                                    <p>
                                        Ton livre gratuit « 500 Idées de business à lancer » est en cours d’acheminement.
                                        Vérifie ta boîte mail et tes messages dans quelques minutes.
                                    </p>
                                    <div className="lf-decline-actions">
                                        <a
                                            href={WHATSAPP_COMMUNITY_URL}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="lf-btn-dark"
                                        >
                                            Rejoindre BoomBooks sur WhatsApp →
                                        </a>
                                        <Link to="/" className="lf-btn-outline">
                                            Retour à l’accueil
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* ── SECTION 5 : FAQ ACCORDÉON (style exact 48-heures) ── */}
                <section id="faq" className="lf-faq-section">
                    <div className="lf-container">
                        <div className="lf-section-head" style={{ marginBottom: 40 }}>
                            <h2 className="lf-h2">
                                FAQ<span className="lf-dot">.</span>
                            </h2>
                        </div>

                        <div className="lf-faq-list">
                            {FAQ_ITEMS.map((item, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <div
                                        key={item.q}
                                        className={`lf-faq-item${isOpen ? ' is-open' : ''}`}
                                    >
                                        <button
                                            type="button"
                                            className="lf-faq-trigger"
                                            aria-expanded={isOpen}
                                            onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                        >
                                            <span>{item.q}</span>
                                            <span className="lf-faq-plus" aria-hidden="true">+</span>
                                        </button>
                                        {isOpen && (
                                            <div className="lf-faq-panel">{item.a}</div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>
            </main>

            {/* ── FOOTER SOMBRE MINIMALISTE (#171717 comme 48-heures.com) ── */}
            <footer className="lf-footer">
                <div className="lf-footer-inner">
                    <div className="lf-footer-wordmark">
                        BOOMBOOKS {new Date().getFullYear()}
                        <span className="lf-dot">.</span>
                    </div>

                    <div className="lf-footer-links">
                        <Link to="/">Accueil</Link>
                        <Link to="/test-pggi">Test PGGI</Link>
                        <Link to="/contact">Contact</Link>
                        <Link to="/privacy">Confidentialité</Link>
                        <Link to="/legal">Mentions légales</Link>
                    </div>

                    <p className="lf-footer-note">
                        BoomBooks — L’antidote de l’ignorance. Aucune promesse de gain rapide : la maîtrise
                        financière et l’entrepreneuriat demandent méthode, patience et discipline.
                    </p>
                </div>
            </footer>
        </div>
    );
}
