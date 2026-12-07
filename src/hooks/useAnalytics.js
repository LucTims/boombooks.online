import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

const VISIT_DAY_KEY = 'bb_media_visit_day_v1';

function generateSessionId() {
    try {
        let sid = sessionStorage.getItem('bb_session_id');
        if (!sid) {
            sid = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
            sessionStorage.setItem('bb_session_id', sid);
        }
        return sid;
    } catch {
        return Math.random().toString(36).substring(2, 15);
    }
}

function getTodayUtcKey() {
    return new Date().toISOString().slice(0, 10);
}

function consumeIsUniqueToday() {
    const today = getTodayUtcKey();
    try {
        const last = localStorage.getItem(VISIT_DAY_KEY);
        if (last === today) return false;
        localStorage.setItem(VISIT_DAY_KEY, today);
        return true;
    } catch {
        return false;
    }
}

function detectIsMobile() {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= 768 || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
}

function classifyTrafficSource(rawSource) {
    const s = String(rawSource || '').toLowerCase().trim();
    if (!s) return 'Direct';
    if (s.includes('facebook') || s.includes('fb.') || s === 'fb' || s.includes('fbclid') || s.includes('l.instagram') === false && s.includes('m.facebook')) return 'Facebook';
    if (s.includes('instagram') || s === 'ig') return 'Instagram';
    if (s.includes('whatsapp') || s.includes('wa.me')) return 'WhatsApp';
    if (s.includes('tiktok')) return 'TikTok';
    if (s.includes('google')) return 'Google';
    if (s.includes('bing') || s.includes('duckduckgo') || s.includes('yahoo') || s.includes('ecosia')) return 'Moteurs (Bing/Autres)';
    if (s.includes('chatgpt') || s.includes('openai')) return 'ChatGPT (IA)';
    if (s.includes('perplexity')) return 'Perplexity (IA)';
    if (s.includes('claude')) return 'Claude (IA)';
    if (s.includes('youtube') || s.includes('youtu.be')) return 'YouTube';
    if (s.includes('t.co') || s.includes('twitter') || s === 'x.com') return 'X (Twitter)';
    if (s.includes('linkedin')) return 'LinkedIn';
    if (s.includes('telegram') || s.includes('t.me')) return 'Telegram';
    if (s.includes('boombooks.shop')) return 'BoomBooks.shop';
    return s.replace(/^www\./, '').slice(0, 60);
}

function getPageFriendlyLabel(path) {
    if (path === '/') return 'Accueil';
    if (path === '/batisseurs') return 'Bâtisseurs';
    if (path === '/histoire') return 'Histoire';
    if (path === '/livres') return 'Livres';
    if (path === '/boutique') return 'Boutique';
    if (path === '/plateformes') return 'Plateformes';
    if (path === '/methode-pggi') return 'Présentation Méthode PGGI';
    if (path.startsWith('/test-pggi')) return 'Test PGGI';
    if (path === '/account') return 'Mon compte';
    if (path.startsWith('/article/')) return decodeURIComponent(path.slice('/article/'.length));
    return path;
}

function sendKeepaliveTrack(payload) {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    try {
        fetch(`${url}/rest/v1/rpc/track_media_event`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                apikey: key,
                Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify(payload),
            keepalive: true,
        }).catch(() => {});
    } catch {
        // ignore network errors
    }
}

export function trackMediaClick(label, path = '') {
    const currentPath = path || (typeof window !== 'undefined' ? window.location.pathname : '/');
    if (currentPath.startsWith('/admin') || currentPath.startsWith('/studio')) return;
    if (!label) return;
    sendKeepaliveTrack({
        p_event_type: 'click',
        p_path: currentPath,
        p_label: String(label).slice(0, 140),
        p_referrer: '',
        p_is_unique_today: false,
        p_is_mobile: detectIsMobile(),
        p_article_slug: '',
    });
}

function cleanText(el) {
    return String(el?.innerText || el?.getAttribute?.('aria-label') || '')
        .replace(/\s+/g, ' ')
        .replace(/[→↗←]+/g, '')
        .trim()
        .slice(0, 70);
}

function resolveClickLabel(target) {
    const trackedEl = target.closest?.('[data-track-click]');
    if (trackedEl) {
        return trackedEl.getAttribute('data-track-click');
    }

    const shareBtn = target.closest?.('.bbm-share-btn');
    if (shareBtn) {
        return 'Partage d’article';
    }

    const link = target.closest?.('a[href]');
    if (!link) return null;

    const href = String(link.getAttribute('href') || '').trim();
    const labelText = cleanText(link);
    const lowerHref = href.toLowerCase();

    if (lowerHref.includes('boombooks.shop')) {
        return `Boutique : ${labelText || 'boombooks.shop'}`;
    }
    if (lowerHref.includes('wa.me') || lowerHref.includes('whatsapp.com')) {
        return `WhatsApp : ${labelText || 'Contact WhatsApp'}`;
    }
    if (lowerHref.includes('tiktok.com')) {
        return 'Plateforme : TikTok';
    }
    if (lowerHref.includes('facebook.com')) {
        return 'Plateforme : Facebook';
    }
    if (lowerHref.startsWith('mailto:')) {
        return 'Contact : Email';
    }
    if (href === '/methode-pggi' || href === '/test-pggi' || href.startsWith('/test-pggi/')) {
        return `Test PGGI : ${labelText || 'Découvrir PGGI'}`;
    }
    if (href === '/boutique') {
        return 'Navigation : Page Boutique';
    }
    if (link.closest?.('.bbm-article-body')) {
        return `Lien dans article : ${labelText || href.slice(0, 50)}`;
    }
    return null;
}

export function useAnalytics() {
    const location = useLocation();
    const currentViewId = useRef(null);
    const startTime = useRef(null);

    useEffect(() => {
        if (location.pathname.startsWith('/admin') || location.pathname.startsWith('/studio')) return;

        const sessionId = generateSessionId();

        // Capture utm_source ou fbclid ou document.referrer
        const params = new URLSearchParams(window.location.search);
        let rawSource = params.get('utm_source');
        if (!rawSource && params.get('fbclid')) rawSource = 'facebook';
        if (!rawSource) {
            try {
                rawSource = sessionStorage.getItem('bb_traffic_source') || '';
            } catch {
                rawSource = '';
            }
        }
        if (!rawSource && document.referrer) {
            try {
                const url = new URL(document.referrer);
                if (url.hostname !== window.location.hostname) {
                    rawSource = url.hostname;
                }
            } catch { /* ignore invalid referrer */ }
        }
        if (rawSource) {
            try {
                sessionStorage.setItem('bb_traffic_source', rawSource);
            } catch { /* ignore */ }
        }

        const path = location.pathname;
        const articleSlug = path.startsWith('/article/')
            ? decodeURIComponent(path.slice('/article/'.length).replace(/\/$/, ''))
            : '';
        const isUniqueToday = consumeIsUniqueToday();
        const isMobile = detectIsMobile();
        const classifiedSource = classifyTrafficSource(rawSource);

        // 1. Compteur agrégé dédié BoomBooks.online (léger, rapide, séparé de boombooks.shop)
        supabase
            .rpc('track_media_event', {
                p_event_type: 'pageview',
                p_path: path,
                p_label: getPageFriendlyLabel(path),
                p_referrer: classifiedSource,
                p_is_unique_today: isUniqueToday,
                p_is_mobile: isMobile,
                p_article_slug: articleSlug,
            })
            .then(() => {})
            .catch(() => {});

        // 2. Conservation de l'enregistrement historique page_views existant
        async function recordView() {
            startTime.current = Date.now();
            const viewId = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2, 15);
            currentViewId.current = viewId;

            await supabase
                .from('page_views')
                .insert({
                    id: viewId,
                    path: path,
                    session_id: sessionId,
                    traffic_source: rawSource || null,
                    duration_seconds: 0,
                });
        }

        recordView();

        return () => {
            if (currentViewId.current && startTime.current) {
                const duration = Math.round((Date.now() - startTime.current) / 1000);
                supabase
                    .rpc('update_page_view_duration', {
                        p_view_id: currentViewId.current,
                        p_session_id: sessionId,
                        p_duration: duration,
                    })
                    .then(() => {});
            }
        };
    }, [location.pathname]);

    // Suivi automatique et léger des clics importants (Boutique, WhatsApp, Test PGGI, Partage, liens d'articles)
    useEffect(() => {
        const onDocClick = (e) => {
            if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/studio')) return;
            const label = resolveClickLabel(e.target);
            if (label) {
                trackMediaClick(label, window.location.pathname);
            }
        };
        document.addEventListener('click', onDocClick, { capture: true, passive: true });
        return () => document.removeEventListener('click', onDocClick, { capture: true });
    }, []);

    // Gérer la fermeture de l'onglet/navigateur
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden' && currentViewId.current && startTime.current) {
                const duration = Math.round((Date.now() - startTime.current) / 1000);
                const sessionId = generateSessionId();
                fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/update_page_view_duration`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
                        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
                    },
                    body: JSON.stringify({
                        p_view_id: currentViewId.current,
                        p_session_id: sessionId,
                        p_duration: duration,
                    }),
                    keepalive: true,
                });
            }
        };

        window.addEventListener('visibilitychange', handleVisibilityChange);
        return () => window.removeEventListener('visibilitychange', handleVisibilityChange);
    }, []);
}
