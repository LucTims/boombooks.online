import { supabase } from './supabaseClient';

const DOWNLOAD_API_BASE = 'https://www.boombooks.shop/api/download';

/**
 * Télécharge directement un livre sur le téléphone ou l'ordinateur de l'utilisateur.
 * Utilise la même API Cloudflare R2 sécurisée que boombooks.shop.
 */
export async function downloadBookFile(bookId, bookTitle = 'Livre') {
    try {
        const { data: sessionData } = await supabase.auth.getSession();
        let token = sessionData?.session?.access_token;

        if (!token) {
            const { data: refreshData } = await supabase.auth.refreshSession();
            token = refreshData?.session?.access_token;
        }

        if (!token) {
            alert('Veuillez vous connecter pour télécharger votre livre.');
            return false;
        }

        const res = await fetch(`${DOWNLOAD_API_BASE}?bookId=${encodeURIComponent(bookId)}&action=download`, {
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || !data.download_url) {
            throw new Error(data.error || `Erreur serveur (${res.status})`);
        }

        const link = document.createElement('a');
        link.href = data.download_url;
        link.download = data.filename || bookTitle;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        return true;
    } catch (err) {
        console.error('Erreur téléchargement livre:', err);
        alert('Impossible de télécharger le livre : ' + (err.message || 'Vérifiez votre connexion.'));
        return false;
    }
}

export { DOWNLOAD_API_BASE };
