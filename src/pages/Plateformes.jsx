import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WHATSAPP_DISPLAY, whatsappLink } from '../lib/landingContent';

const PLATFORMS = [
    {
        id: 'shop',
        name: 'Librairie BoomBooks.shop',
        handle: 'boombooks.shop',
        desc: 'Notre librairie officielle (+1 000 livres numériques, guides BRVM et formules d’abonnement).',
        cta: 'Ouvrir la boutique',
        href: 'https://boombooks.shop',
        external: true,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 7h12l1 13H5z" />
                <path d="M9 7V6a3 3 0 0 1 6 0v1" />
            </svg>
        ),
    },
    {
        id: 'whatsapp',
        name: 'WhatsApp Officiel',
        handle: WHATSAPP_DISPLAY,
        desc: 'Échangez directement avec notre équipe pour vos questions, commandes ou l’accompagnement BRVM.',
        cta: 'Écrire sur WhatsApp',
        href: whatsappLink('Bonjour BoomBooks, je vous contacte depuis boombooks.online.'),
        external: true,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
        ),
    },
    {
        id: 'tiktok',
        name: 'TikTok BoomBooks',
        handle: '@boombooks2',
        desc: 'Formats courts, analyses rapides, extraits de livres et décryptages business chaque semaine.',
        cta: 'Suivre sur TikTok',
        href: 'https://tiktok.com/@boombooks2',
        external: true,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
            </svg>
        ),
    },
    {
        id: 'facebook',
        name: 'Facebook BoomBooks',
        handle: '@boombooks5',
        desc: 'Rejoignez la communauté, nos publications visuelles, classements et débats autour de la finance.',
        cta: 'Suivre sur Facebook',
        href: 'https://www.facebook.com/boombooks5',
        external: true,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
            </svg>
        ),
    },
    {
        id: 'email',
        name: 'Rédaction & Partenariats',
        handle: 'www.boombooks1@gmail.com',
        desc: 'Pour les propositions d’interviews, partenariats médias, sponsoring ou demandes presse.',
        cta: 'Envoyer un email',
        href: 'mailto:www.boombooks1@gmail.com?subject=Contact%20BoomBooks%20Media',
        external: false,
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <polyline points="22,6 12,13 2,6" />
            </svg>
        ),
    },
    {
        id: 'pggi',
        name: 'Diagnostic Test PGGI',
        handle: 'boombooks.online/methode-pggi',
        desc: 'Découvrez gratuitement votre étape financière actuelle (Penser, Gagner, Gérer ou Investir).',
        cta: 'Découvrir & passer le test',
        to: '/methode-pggi',
        icon: (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
        ),
    },
];

export default function Plateformes() {
    const [name, setName] = useState('');
    const [topic, setTopic] = useState('Rédaction / Proposition de sujet');
    const [message, setMessage] = useState('');

    const handleWhatsAppSubmit = (e) => {
        e.preventDefault();
        const composed = [
            'Bonjour BoomBooks,',
            name.trim() ? `Nom : ${name.trim()}` : null,
            `Objet : ${topic}`,
            message.trim() ? `Message : ${message.trim()}` : null,
        ]
            .filter(Boolean)
            .join('\n');
        window.open(whatsappLink(composed), '_blank', 'noopener,noreferrer');
    };

    const emailHref = `mailto:www.boombooks1@gmail.com?subject=${encodeURIComponent(
        `[BoomBooks] ${topic}`
    )}&body=${encodeURIComponent(
        `${name.trim() ? `Nom : ${name.trim()}\n\n` : ''}${message.trim() || 'Bonjour équipe BoomBooks,'}`
    )}`;

    return (
        <div className="bbm-container" style={{ paddingBottom: 72 }}>
            <header className="bbm-rubric-header">
                <span className="bbm-kicker" style={{ marginBottom: 4 }}>
                    ÉCOSYSTÈME &amp; CONTACT
                </span>
                <h1 className="bbm-rubric-title">Nos Plateformes</h1>
                <p className="bbm-rubric-desc">
                    Retrouvez BoomBooks sur l’ensemble de nos réseaux officiels ou contactez directement la rédaction
                    et le support.
                </p>
            </header>

            <section aria-label="Plateformes officielles BoomBooks">
                <div className="bbm-platforms-grid">
                    {PLATFORMS.map((item) => (
                        <div key={item.id} className="bbm-platform-card">
                            <div className="bbm-platform-head">
                                <span className="bbm-platform-icon">{item.icon}</span>
                            </div>

                            <h2 className="bbm-platform-title">{item.name}</h2>
                            <p className="bbm-platform-desc">{item.desc}</p>

                            {item.to ? (
                                <Link to={item.to} className="bbm-btn-outline-blue" style={{ alignSelf: 'flex-start' }}>
                                    {item.cta} <span aria-hidden="true">→</span>
                                </Link>
                            ) : (
                                <a
                                    href={item.href}
                                    target={item.external ? '_blank' : undefined}
                                    rel={item.external ? 'noopener noreferrer' : undefined}
                                    className="bbm-btn-outline-blue"
                                    style={{ alignSelf: 'flex-start' }}
                                >
                                    {item.cta} <span aria-hidden="true">→</span>
                                </a>
                            )}
                        </div>
                    ))}
                </div>
            </section>

            <section className="bbm-contact-box" aria-labelledby="contact-direct-title">
                <div>
                    <span className="bbm-kicker">Contact Direct</span>
                    <h2
                        id="contact-direct-title"
                        className="bbm-section-title"
                        style={{ marginBottom: 12 }}
                    >
                        Écrire à l’équipe BoomBooks<span>.</span>
                    </h2>
                    <p style={{ fontSize: 15, lineHeight: 1.65, color: 'var(--bbm-muted)', marginBottom: 20 }}>
                        Vous souhaitez proposer un portrait de bâtisseur, nouer un partenariat média, poser une
                        question sur la boutique ou obtenir un accompagnement pour la BRVM ? Préparez votre message
                        ci-contre et envoyez-le en un clic.
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
                        <div>
                            <strong>WhatsApp :</strong> {WHATSAPP_DISPLAY}
                        </div>
                        <div>
                            <strong>Email :</strong> www.boombooks1@gmail.com
                        </div>
                        <div>
                            <strong>Disponibilité :</strong> Afrique francophone &amp; Diaspora
                        </div>
                    </div>
                </div>

                <form onSubmit={handleWhatsAppSubmit}>
                    <div className="bbm-form-group">
                        <label htmlFor="bbm-contact-name">Votre nom</label>
                        <input
                            id="bbm-contact-name"
                            type="text"
                            className="bbm-form-input"
                            placeholder="Ex. Jean-Paul M."
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    </div>

                    <div className="bbm-form-group">
                        <label htmlFor="bbm-contact-topic">Sujet</label>
                        <select
                            id="bbm-contact-topic"
                            className="bbm-form-select"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                        >
                            <option value="Rédaction / Proposition de sujet">Rédaction / Proposition de sujet</option>
                            <option value="Partenariat & Sponsoring Média">Partenariat &amp; Sponsoring Média</option>
                            <option value="Boutique & Commande boombooks.shop">Boutique &amp; Commande boombooks.shop</option>
                            <option value="Le Cabinet BoomBooks (BRVM)">Le Cabinet BoomBooks (BRVM)</option>
                            <option value="Autre demande">Autre demande</option>
                        </select>
                    </div>

                    <div className="bbm-form-group">
                        <label htmlFor="bbm-contact-msg">Votre message</label>
                        <textarea
                            id="bbm-contact-msg"
                            rows={4}
                            className="bbm-form-textarea"
                            placeholder="Décrivez brièvement votre demande..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                        />
                    </div>

                    <div className="bbm-banner-actions">
                        <button type="submit" className="bbm-btn-outline-blue">
                            Envoyer via WhatsApp →
                        </button>
                        <a href={emailHref} className="bbm-btn-outline-blue">
                            Envoyer par Email
                        </a>
                    </div>
                </form>
            </section>
        </div>
    );
}
