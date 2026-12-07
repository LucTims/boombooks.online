import { Link } from 'react-router-dom';
import { useAuth } from '../lib/AuthContext';

export default function MediaFooter() {
    const { user } = useAuth();

    return (
        <footer className="bbm-footer">
            <div className="bbm-container">
                <div className="bbm-footer-main">
                    <div>
                        <Link to="/" className="bbm-footer-brand-name">
                            BoomBooks
                        </Link>
                        <p className="bbm-footer-desc">
                            Le média de référence sur la culture financière, les bâtisseurs, l’histoire économique et
                            l’investissement en Afrique francophone.
                        </p>
                    </div>

                    <div>
                        <h4 className="bbm-footer-col-title">Rubriques</h4>
                        <ul className="bbm-footer-links">
                            <li><Link to="/">Accueil</Link></li>
                            <li><Link to="/batisseurs">Bâtisseurs</Link></li>
                            <li><Link to="/histoire">Histoire</Link></li>
                            <li><Link to="/livres">Livres</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="bbm-footer-col-title">Écosystème</h4>
                        <ul className="bbm-footer-links">
                            <li><Link to="/methode-pggi">Test PGGI gratuit</Link></li>
                            <li><Link to="/boutique">Boutique &amp; Services</Link></li>
                            <li>
                                <a href="https://boombooks.shop" target="_blank" rel="noopener noreferrer">
                                    Librairie boombooks.shop ↗
                                </a>
                            </li>
                            <li><Link to={user ? '/account' : '/login'}>{user ? 'Mon compte' : 'Connexion'}</Link></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="bbm-footer-col-title">Plateformes &amp; Aide</h4>
                        <ul className="bbm-footer-links">
                            <li><Link to="/plateformes">Nos plateformes &amp; Contact</Link></li>
                            <li><Link to="/faq">Questions fréquentes (FAQ)</Link></li>
                            <li>
                                <a href="https://tiktok.com/@boombooks2" target="_blank" rel="noopener noreferrer">
                                    TikTok (@boombooks2)
                                </a>
                            </li>
                            <li>
                                <a href="mailto:www.boombooks1@gmail.com">www.boombooks1@gmail.com</a>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="bbm-footer-bottom">
                    <p>© {new Date().getFullYear()} BoomBooks. Tous droits réservés.</p>
                    <div className="bbm-footer-legal">
                        <Link to="/privacy">Confidentialité</Link>
                        <Link to="/cookies">Cookies</Link>
                        <Link to="/terms">CGV / CGU</Link>
                        <Link to="/legal">Mentions légales</Link>
                    </div>
                </div>
            </div>
        </footer>
    );
}
