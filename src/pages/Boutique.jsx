import { Link } from 'react-router-dom';
import { CABINET, LIBRARY_PLANS, whatsappLink } from '../lib/landingContent';

const SHOP_URL = 'https://boombooks.shop';

const FLAGSHIP_BOOKS = [
    {
        id: 'liberte-financiere',
        badge: 'Best-Seller',
        badgeTone: 'red',
        category: 'Finance personnelle · Étape Gérer',
        title: 'En route vers la liberté financière',
        desc: 'Le manuel concret pour stopper les fuites financières, structurer votre budget en FCFA et bâtir votre premier capital de départ.',
        image: '/images/landing/livre-liberte-financiere.webp',
        price: '655 FCFA',
        note: 'Format numérique · Accès immédiat',
        href: 'https://boombooks.shop/book/en-route-vers-la-liberte-financiere-boombooks',
    },
    {
        id: 'guide-brvm',
        badge: '+10 000 lecteurs',
        badgeTone: 'dark',
        category: 'Investissement · Étape Investir',
        title: 'Le Guide complet pour investir à la BRVM',
        desc: 'Tout comprendre sur la Bourse Régionale des Valeurs Mobilières : choisir sa SGI, analyser une action cotée et toucher ses premiers dividendes.',
        image: '/images/landing/livre-guide-brvm.webp',
        price: '655 FCFA',
        note: 'Format numérique · Accès immédiat',
        href: 'https://boombooks.shop/book/guide-complet-pour-investir-a-la-brvm-boombooks',
    },
    {
        id: 'napoleon-hill',
        badge: 'Classique PGGI',
        badgeTone: 'dark',
        category: 'État d’esprit · Étape Penser',
        title: 'Réfléchissez et devenez riche',
        desc: 'Le pilier fondamental de la mentalité des bâtisseurs : vision long terme, discipline quotidienne et persévérance stratégique.',
        image: '/images/landing/livre-reflechissez-devenez-riche.jpg',
        price: 'Disponible',
        note: 'Sur la librairie boombooks.shop',
        href: 'https://boombooks.shop/book/reflechissez-et-devenez-riche-napoleon-hill-3',
    },
];

export default function Boutique() {
    const cabinetHref = whatsappLink(
        'Bonjour BoomBooks, je souhaite être accompagné(e) par Le Cabinet pour ouvrir mon compte-titres BRVM.'
    );
    const formationHref = whatsappLink(
        'Bonjour BoomBooks, je souhaite obtenir la Formation Vidéo « Investir à la BRVM : de zéro à votre premier ordre ».'
    );

    return (
        <div>
            <div className="bbm-container">
                <header className="bbm-rubric-header">
                    <span className="bbm-kicker" style={{ marginBottom: 4 }}>
                        BOUTIQUE &amp; SERVICES OFFICIELS
                    </span>
                    <h1 className="bbm-rubric-title">Livres, Guides &amp; Accompagnement</h1>
                    <p className="bbm-rubric-desc">
                        De la librairie numérique (+1 000 ouvrages accessibles sur téléphone) à l’accompagnement
                        individuel pour investir à la BRVM : accédez à tous les produits BoomBooks sur notre boutique
                        officielle <strong>boombooks.shop</strong>.
                    </p>
                    <div className="bbm-banner-actions" style={{ marginTop: 22 }}>
                        <a
                            href={SHOP_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bbm-btn-outline-blue"
                        >
                            Accéder à boombooks.shop ↗
                        </a>
                        <Link to="/methode-pggi" className="bbm-btn-outline-blue">
                            Quel livre choisir ? Faire le Test PGGI
                        </Link>
                    </div>
                </header>
            </div>

            <section className="bbm-section" style={{ paddingTop: 8 }}>
                <div className="bbm-container">
                    <div className="bbm-section-head">
                        <div>
                            <h2 className="bbm-section-title">
                                Nos ouvrages phares<span>.</span>
                            </h2>
                            <p className="bbm-section-sub">
                                Téléchargement instantané et lecture mobile via boombooks.shop.
                            </p>
                        </div>
                        <a
                            href={`${SHOP_URL}/livres`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bbm-section-link"
                        >
                            Catalogue (+1 000 livres) ↗
                        </a>
                    </div>

                    <div className="bbm-products-grid">
                        {FLAGSHIP_BOOKS.map((book) => (
                            <article key={book.id} className="bbm-product-card">
                                <div className="bbm-product-visual">
                                    <span
                                        className={`bbm-product-badge${
                                            book.badgeTone === 'dark' ? ' bbm-product-badge--dark' : ''
                                        }`}
                                    >
                                        {book.badge}
                                    </span>
                                    <img src={book.image} alt={book.title} loading="lazy" />
                                </div>
                                <div className="bbm-product-content">
                                    <span className="bbm-kicker">{book.category}</span>
                                    <h3 className="bbm-product-title">{book.title}</h3>
                                    <p className="bbm-product-desc">{book.desc}</p>
                                    <div className="bbm-product-price-row">
                                        <span className="bbm-product-price">{book.price}</span>
                                        <span className="bbm-product-note">{book.note}</span>
                                    </div>
                                    <a
                                        href={book.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="bbm-btn-outline-blue"
                                        style={{ width: '100%' }}
                                    >
                                        Voir sur boombooks.shop ↗
                                    </a>
                                </div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="bbm-section bbm-section--tinted">
                <div className="bbm-container">
                    <div className="bbm-section-head">
                        <div>
                            <h2 className="bbm-section-title">
                                Nos services &amp; accompagnements<span>.</span>
                            </h2>
                            <p className="bbm-section-sub">
                                Des programmes concrets pour passer de la compréhension à votre premier ordre en Bourse.
                            </p>
                        </div>
                    </div>

                    <div className="bbm-services-grid">
                        <div className="bbm-service-box">
                            <span className="bbm-kicker">
                                {CABINET.badge}
                            </span>
                            <h3 className="bbm-product-title" style={{ fontSize: 28, marginBottom: 12 }}>
                                {CABINET.eyebrow} : {CABINET.title}
                            </h3>
                            <p className="bbm-product-desc">{CABINET.text}</p>
                            <ul className="bbm-check-list">
                                {CABINET.points.map((point) => (
                                    <li key={point}>
                                        <span className="bbm-check-dot" aria-hidden="true" />
                                        <span>{point}</span>
                                    </li>
                                ))}
                            </ul>
                            <div
                                className="bbm-product-price-row"
                                style={{ marginTop: 'auto' }}
                            >
                                <span className="bbm-product-price">
                                    {CABINET.price.toLocaleString('fr-FR')} FCFA
                                </span>
                                <span className="bbm-product-note">
                                    {CABINET.priceNote}
                                </span>
                            </div>
                            <a
                                href={cabinetHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bbm-btn-outline-blue"
                                style={{ width: '100%' }}
                            >
                                {CABINET.cta} →
                            </a>
                        </div>

                        <div className="bbm-service-box">
                            <span className="bbm-kicker">Formation Vidéo &amp; Bibliothèque Illimitée</span>
                            <h3 className="bbm-product-title" style={{ fontSize: 28, marginBottom: 12 }}>
                                Investir à la BRVM : de zéro à votre premier ordre
                            </h3>
                            <p className="bbm-product-desc">
                                Une formation 100 % pratique sur téléphone pour ouvrir votre compte-titres, analyser
                                vos premières entreprises cotées et passer vos ordres en toute autonomie.
                            </p>
                            <ul className="bbm-check-list">
                                {LIBRARY_PLANS.map((plan) => (
                                    <li key={plan.id}>
                                        <span className="bbm-check-dot" aria-hidden="true" />
                                        <span>
                                            <strong>{plan.name}</strong> ({plan.price.toLocaleString('fr-FR')} FCFA/mois)
                                            : {plan.text}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <div className="bbm-banner-actions" style={{ marginTop: 'auto' }}>
                                <a
                                    href={formationHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bbm-btn-outline-blue"
                                    style={{ flex: 1 }}
                                >
                                    Formation BRVM (5 000 FCFA)
                                </a>
                                <a
                                    href={`${SHOP_URL}/abonnement`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bbm-btn-outline-blue"
                                    style={{ flex: 1 }}
                                >
                                    Voir les abonnements ↗
                                </a>
                            </div>
                        </div>
                    </div>

                    <div className="bbm-payment-bar">
                        <div>
                            <strong style={{ display: 'block', fontSize: 14, color: 'var(--bbm-black)' }}>
                                Paiements sécurisés dans 25 pays d’Afrique et dans la diaspora
                            </strong>
                            <span style={{ fontSize: 13, color: 'var(--bbm-muted)' }}>
                                Mobile Money (MTN MoMo, Orange Money, Moov, Wave) et cartes bancaires sur boombooks.shop.
                            </span>
                        </div>
                        <div className="bbm-payment-logos">
                            <img src="/logo/momo.svg" alt="MTN MoMo" />
                            <img src="/logo/orange_money.svg" alt="Orange Money" />
                            <img src="/logo/visa.svg" alt="Visa" />
                            <img src="/logo/mastercard.svg" alt="Mastercard" />
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
