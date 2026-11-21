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

/* Annotations jaune feutre tracées à la main (souligné crayon, encerclé ovale, coup de pinceau) */
function SketchMark({ variant = 'underline', children, className = '' }) {
    return (
        <span className={`lf-sketch lf-sketch--${variant} ${className}`}>
            <span className="lf-sketch-text">{children}</span>
            {variant === 'underline' && (
                <svg
                    className="lf-sketch-svg lf-sketch-svg--underline"
                    viewBox="0 0 220 18"
                    preserveAspectRatio="none"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M3 10.5C58 5.2 146 4.8 216 9.5"
                        stroke="#FACC15"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                    />
                    <path
                        d="M12 14.2C72 10.4 152 10.2 211 13.8"
                        stroke="#F5B800"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        opacity="0.9"
                    />
                    <path
                        d="M28 7.5C86 4.2 148 4.4 196 6.8"
                        stroke="#FDE047"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        opacity="0.85"
                    />
                </svg>
            )}
            {variant === 'circle' && (
                <svg
                    className="lf-sketch-svg lf-sketch-svg--circle"
                    viewBox="0 0 220 96"
                    preserveAspectRatio="none"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M24 22C68 5 178 6 206 32C223 48 212 76 168 85C116 95 36 90 14 68C-2 52 12 22 66 13C118 4 188 12 204 38"
                        stroke="#FACC15"
                        strokeWidth="3.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M18 34C48 11 164 10 198 34C216 47 204 74 152 84C98 94 28 84 12 60"
                        stroke="#F5B800"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        opacity="0.85"
                    />
                </svg>
            )}
            {variant === 'brush' && (
                <svg
                    className="lf-sketch-svg lf-sketch-svg--brush"
                    viewBox="0 0 260 22"
                    preserveAspectRatio="none"
                    fill="none"
                    aria-hidden="true"
                >
                    <path
                        d="M4 13.5C64 8.2 178 7.2 254 11.2"
                        stroke="#FACC15"
                        strokeWidth="11"
                        strokeLinecap="round"
                    />
                    <path
                        d="M14 15.8C82 12.2 184 10.6 244 13.5"
                        stroke="#F5B800"
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        opacity="0.6"
                    />
                    <path
                        d="M172 10.5C204 9.5 232 9.8 256 12.2"
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                        strokeDasharray="6 8"
                        strokeLinecap="round"
                        opacity="0.45"
                    />
                </svg>
            )}
        </span>
    );
}

/* Hexagone plein bicolore (style étapes numérotées avec légère facette diagonale) */
function StepHexagon({ num, primary, shade }) {
    return (
        <div className="lf-step-hex" aria-hidden="true">
            <svg viewBox="0 0 100 112" fill="none">
                <polygon points="50,2 97,29 97,83 50,110 3,83 3,29" fill={primary} />
                <polygon points="50,2 97,29 97,83 50,110" fill={shade} opacity="0.22" />
            </svg>
            <span className="lf-step-hex-num">{num}</span>
        </div>
    );
}

function BenefitIcon({ type }) {
    if (type === 'save') {
        return (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v10" />
                <path d="M15 9.5a3 3 0 0 0-3-1.5c-1.7 0-3 .9-3 2s1.3 2 3 2 3 .9 3 2-1.3 2-3 2a3 3 0 0 1-3-1.5" />
            </svg>
        );
    }
    if (type === 'manage') {
        return (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <line x1="3" y1="10" x2="21" y2="10" />
                <line x1="9" y1="15" x2="15" y2="15" />
            </svg>
        );
    }
    return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
            <polyline points="17 6 23 6 23 12" />
        </svg>
    );
}

const THREE_TIPS = [
    {
        num: '1',
        label: 'Astuce 1',
        primary: '#0073C6',
        shade: '#004E8A',
        text: 'Fais un bilan de toutes tes entrées d’argent, absolument toutes : même si c’est ton gars ou ta go, note‑les.',
    },
    {
        num: '2',
        label: 'Astuce 2',
        primary: '#00B5D8',
        shade: '#00829B',
        text: 'Analyse toutes tes sorties d’argent, absolument toutes : même l’argent de transport, note‑le.',
    },
    {
        num: '3',
        label: 'Astuce 3',
        primary: '#10B981',
        shade: '#047857',
        text: 'Compte toutes les personnes capables de te prêter de l’argent : même ta mère, note‑les.',
    },
];

const BOOK_BENEFITS = [
    {
        icon: 'save',
        title: 'Épargner',
        text: 'Mettre de côté régulièrement avec une méthode simple, même si tu gagnes très peu aujourd’hui.',
    },
    {
        icon: 'manage',
        title: 'Gérer ce que tu as déjà',
        text: 'Stopper les fins de mois à zéro et donner un rôle précis à chaque franc qui passe entre tes mains.',
    },
    {
        icon: 'fund',
        title: 'Créer ton fonds pour lancer ton business',
        text: 'Constituer pas à pas ton vrai capital de démarrage sans dépendre d’un prêt bancaire.',
    },
];

const FAQ_ITEMS = [
    {
        q: 'Est-ce que je vais quand même recevoir mon livre gratuit « 500 Idées de business » ?',
        a: 'Oui, bien sûr. Ton livre gratuit est déjà en cours d’envoi et arrive dans les 5 prochaines minutes. Ce livre est simplement un complément pour t’aider à réunir ton capital.',
    },
    {
        q: 'Comment je reçois « En route vers la liberté financière » après paiement ?',
        a: 'L’accès est immédiat. Dès que ton paiement de 655 FCFA est validé sur la boutique BoomBooks, tu peux le lire tout de suite sur ton téléphone ou ton ordinateur.',
    },
    {
        q: 'Quels moyens de paiement sont acceptés ?',
        a: 'Tu peux payer par Mobile Money (Orange Money, MTN MoMo, Wave, Moov Money selon ton pays) ou par carte bancaire.',
    },
    {
        q: 'Et si je gagne très peu en ce moment ?',
        a: 'C’est justement pour ça que ce livre existe. Il te montre comment réorganiser ce que tu gagnes déjà, même peu, pour dégager ton premier fonds de démarrage.',
    },
    {
        q: 'Pourquoi le livre est-il à 655 FCFA ?',
        a: 'C’est notre prix de lancement pour permettre à un maximum de futurs entrepreneurs en Afrique francophone de démarrer sur des bases financières solides.',
    },
];

export default function LiberteFinanciereOffer() {
    const [declined, setDeclined] = useState(false);
    const [openFaq, setOpenFaq] = useState(0);

    useEffect(() => {
        document.title = 'Merci · Ton livre gratuit arrive | BoomBooks';
        window.scrollTo(0, 0);
    }, []);

    const trackChoice = (choice) => {
        try {
            sessionStorage.setItem(`bb_oto_${choice}`, 'true');
            const sid = sessionStorage.getItem('bb_session_id');
            if (sid) {
                supabase
                    .from('page_views')
                    .insert({
                        path: `/liberte-financiere#${choice}`,
                        session_id: sid,
                        traffic_source: `tunnel_${choice}`,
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
        trackChoice('declined');
        setDeclined(true);
    };

    return (
        <div className="lf-page">
            <main>
                {/* ── 1. MERCI + LIVRE ARRIVE + ACCROCHE + IMAGE CAPITAL + CONSTAT ── */}
                <section className="lf-top-hero">
                    <div className="lf-container">
                        <h1 className="lf-merci-title">
                            Merci<span className="lf-dot">.</span>
                        </h1>

                        <div className="lf-merci-box" role="status">
                            <p className="lf-merci-line1">
                                <span className="lf-merci-check">
                                    <CheckSvg size={13} />
                                </span>
                                <span>Ton livre gratuit arrive dans 5 minutes.</span>
                            </p>
                            <p className="lf-merci-line2">Lis ceci en attendant.</p>
                        </div>

                        <h2 className="lf-hook-h2">
                            <span className="lf-hook-l1">
                                Tu as maintenant <SketchMark variant="underline">500 idées</SketchMark>.
                            </span>
                            <span className="lf-hook-l2">
                                Mais avec <span className="lf-accent">quel argent</span>
                            </span>
                            <span className="lf-hook-l3">
                                vas&#8209;tu <span className="lf-accent">te lancer&#8239;?</span>
                            </span>
                        </h2>

                        {/* Sortie discrète placée entre l’accroche et l’image */}
                        <div className="lf-hero-decline">
                            {!declined ? (
                                <button type="button" className="lf-decline-btn" onClick={handleDecline}>
                                    Non merci, je veux seulement mon livre gratuit.
                                </button>
                            ) : (
                                <div className="lf-decline-msg" role="status">
                                    <span
                                        className="lf-merci-check"
                                        style={{ width: 32, height: 32, margin: '0 auto' }}
                                    >
                                        <CheckSvg size={16} />
                                    </span>
                                    <h3>C’est bien noté !</h3>
                                    <p>
                                        Ton livre gratuit « 500 Idées de business » arrive dans quelques minutes.
                                        Vérifie ta boîte mail et tes messages.
                                    </p>
                                    <div className="lf-decline-actions">
                                        <a
                                            href={WHATSAPP_COMMUNITY_URL}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="lf-btn-dark-cta"
                                            style={{ padding: '10px 18px', fontSize: 13.5 }}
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

                        <div className="lf-capital-frame">
                            <img
                                src="/images/tunnel/capital-hero.jpg"
                                alt="Jeune entrepreneur africain planifiant son capital de départ"
                            />
                            <div className="lf-capital-vignette" aria-hidden="true" />
                        </div>

                        <p className="lf-truth-statement">
                            On le sait tous : l’<span className="lf-blue">idée</span> n’a jamais été le problème. Ce
                            qui bloque la majorité des futurs entrepreneurs, c’est le{' '}
                            <SketchMark variant="circle" className="lf-accent">
                                capital
                            </SketchMark>
                            .
                        </p>
                    </div>
                </section>

                {/* ── 2. LES 3 ASTUCES EN LISTE VERTICALE (HEXAGONES PLEINS NUMÉROTÉS) ── */}
                <section className="lf-section">
                    <div className="lf-container">
                        <div className="lf-section-head">
                            <h2 className="lf-h2">
                                Alors voici 3 astuces pour avoir ton{' '}
                                <SketchMark variant="brush">capital de départ</SketchMark>
                                <span className="lf-dot">.</span>
                            </h2>
                        </div>

                        <div className="lf-steps-list">
                            {THREE_TIPS.map((tip) => (
                                <div key={tip.num} className="lf-step-row">
                                    <StepHexagon num={tip.num} primary={tip.primary} shade={tip.shade} />
                                    <div className="lf-step-body">
                                        <span className="lf-step-label">{tip.label}</span>
                                        <p className="lf-step-text">{tip.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ── 3. TRANSITION + LIVRE + 1ER BOUTON ── */}
                <section className="lf-section">
                    <div className="lf-container">
                        <div className="lf-transition-wrap">
                            <p>
                                Ces 3 astuces sont juste un début. Si tu veux aller plus loin et résoudre vraiment ton
                                problème de capital, nous avons écrit le livre{' '}
                                <strong>En route vers la liberté financière</strong>.
                            </p>
                            <p>
                                Il te donne les <strong>astuces et méthodes concrètes de la vie de tous les jours</strong>{' '}
                                pour te créer ton capital afin de lancer ton business,{' '}
                                <strong>même si tu gagnes très peu</strong>.
                            </p>
                        </div>

                        <div className="lf-book-row">
                            <div className="lf-book-cover-wrap">
                                <img
                                    src="/images/landing/livre-liberte-financiere.webp"
                                    alt="Couverture du livre En route vers la liberté financière"
                                    loading="lazy"
                                />
                            </div>
                            <div className="lf-book-copy">
                                <h3>En route vers la liberté financière</h3>
                                <p>
                                    Le guide pratique qui te montre pas à pas comment assainir tes finances, réunir ton
                                    capital et préparer le lancement de ton activité.
                                </p>
                                <a
                                    href={SHOP_BOOK_URL}
                                    onClick={() => trackChoice('accepted_top')}
                                    className="lf-btn-dark-cta"
                                >
                                    <span>Obtenir le livre</span>
                                    <span aria-hidden="true">→</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ── 4. LES 3 BÉNÉFICES (SANS CASES) ── */}
                <section className="lf-section">
                    <div className="lf-container">
                        <div className="lf-section-head">
                            <h2 className="lf-h2">
                                Dans ce livre, tu vas apprendre à<span className="lf-dot">…</span>
                            </h2>
                        </div>

                        <div className="lf-benefits-list">
                            {BOOK_BENEFITS.map((b) => (
                                <div key={b.title} className="lf-benefit-row">
                                    <div className="lf-benefit-ico">
                                        <BenefitIcon type={b.icon} />
                                    </div>
                                    <div>
                                        <h3>{b.title}</h3>
                                        <p>{b.text}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                {/* ── 5. PRIX DE LANCEMENT 655 FCFA + BOUTON (SANS CASE) ── */}
                <section id="offre" className="lf-section">
                    <div className="lf-container">
                        <div className="lf-price-block">
                            <span className="lf-launch-pill">Prix de lancement</span>

                            <div className="lf-price-row">
                                <span className="lf-price-old">3 000 FCFA</span>
                                <span className="lf-price-now">
                                    <SketchMark variant="circle">655 FCFA</SketchMark>
                                </span>
                            </div>

                            <p className="lf-price-sub">
                                Le livre <strong>En route vers la liberté financière</strong> est actuellement au prix
                                de lancement de <strong>655 FCFA</strong>. Accès immédiat sur téléphone et ordinateur.
                            </p>

                            <a
                                href={SHOP_BOOK_URL}
                                onClick={() => trackChoice('accepted_offer')}
                                className="lf-primary-cta"
                            >
                                <span>Obtenir le livre maintenant</span>
                                <span aria-hidden="true">→</span>
                            </a>

                            <p className="lf-pay-note">
                                Paiement sécurisé · Orange Money, MTN MoMo, Wave, Moov & Carte bancaire
                            </p>

                            <div className="lf-decline-wrap">
                                {!declined ? (
                                    <button type="button" className="lf-decline-btn" onClick={handleDecline}>
                                        Non merci, je veux seulement mon livre gratuit.
                                    </button>
                                ) : (
                                    <div className="lf-decline-msg" role="status">
                                        <span
                                            className="lf-merci-check"
                                            style={{ width: 34, height: 34, margin: '0 auto' }}
                                        >
                                            <CheckSvg size={17} />
                                        </span>
                                        <h3>C’est bien noté !</h3>
                                        <p>
                                            Ton livre gratuit « 500 Idées de business » arrive dans quelques minutes.
                                            Vérifie ta boîte mail et tes messages.
                                        </p>
                                        <div className="lf-decline-actions">
                                            <a
                                                href={WHATSAPP_COMMUNITY_URL}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="lf-btn-dark-cta"
                                                style={{ padding: '10px 18px', fontSize: 13.5 }}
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
                    </div>
                </section>

                {/* ── 6. FAQ ── */}
                <section id="faq" className="lf-section">
                    <div className="lf-container">
                        <div className="lf-section-head" style={{ marginBottom: 24 }}>
                            <h2 className="lf-h2">
                                FAQ<span className="lf-dot">.</span>
                            </h2>
                        </div>

                        <div className="lf-faq-list">
                            {FAQ_ITEMS.map((item, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <div key={item.q} className={`lf-faq-item${isOpen ? ' is-open' : ''}`}>
                                        <button
                                            type="button"
                                            className="lf-faq-trigger"
                                            aria-expanded={isOpen}
                                            onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                                        >
                                            <span>{item.q}</span>
                                            <span className="lf-faq-plus" aria-hidden="true">+</span>
                                        </button>
                                        {isOpen && <div className="lf-faq-panel">{item.a}</div>}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* ── 7. DERNIER BOUTON FINAL : « OUI, JE VEUX LE LIVRE » ── */}
                <section className="lf-final-cta-section">
                    <div className="lf-container">
                        <div className="lf-final-cta-inner">
                            <h2>
                                Prêt à bâtir ton{' '}
                                <SketchMark variant="underline">capital de départ</SketchMark>
                                <span className="lf-dot"> ?</span>
                            </h2>
                            <p>
                                Obtiens <strong>En route vers la liberté financière</strong> dès maintenant à{' '}
                                <strong>655 FCFA</strong>.
                            </p>
                            <a
                                href={SHOP_BOOK_URL}
                                onClick={() => trackChoice('accepted_bottom')}
                                className="lf-primary-cta"
                            >
                                <span>Oui, je veux le livre</span>
                                <span aria-hidden="true">→</span>
                            </a>
                        </div>
                    </div>
                </section>
            </main>

            {/* ── 8. FOOTER (SEUL BLOC SÉPARÉ) ── */}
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
                        BoomBooks : l’antidote de l’ignorance. Aucune promesse de gain rapide : la réussite financière
                        et entrepreneuriale repose sur la discipline, l’apprentissage et le passage à l’action.
                    </p>
                </div>
            </footer>
        </div>
    );
}
