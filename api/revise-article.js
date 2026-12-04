import { applyCorsAndSecurityHeaders, parseJsonBody } from '../lib/mcp/auth.js';
import { getSupabaseAdmin } from '../lib/mcp/supabaseAdmin.js';
import { reviseFacebookPostForWeb } from '../lib/editorial/aiReviser.js';

const ADMIN_EMAIL = 'www.martau@gmail.com';

async function verifyAdminSupabaseUser(req) {
    const authHeader = String(req.headers?.authorization || req.headers?.Authorization || '');
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
        return { ok: false, status: 401, error: 'Session admin requise.' };
    }

    const token = match[1].trim();
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
        return { ok: false, status: 401, error: 'Session expirée ou invalide.' };
    }

    const email = String(data.user.email || '').toLowerCase();
    if (email === ADMIN_EMAIL) {
        return { ok: true, user: data.user };
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();

    if (profile?.role === 'admin') {
        return { ok: true, user: data.user };
    }

    return { ok: false, status: 403, error: 'Accès réservé aux administrateurs BoomBooks.' };
}

export default async function handler(req, res) {
    applyCorsAndSecurityHeaders(res);

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    try {
        const auth = await verifyAdminSupabaseUser(req);
        if (!auth.ok) {
            return res.status(auth.status).json({ error: auth.error });
        }

        const body = await parseJsonBody(req);
        const rawText = String(body?.raw_text || '').trim();
        if (!rawText) {
            return res.status(400).json({ error: 'Le texte à réviser est vide.' });
        }

        const revised = await reviseFacebookPostForWeb(rawText);
        return res.status(200).json(revised);
    } catch (err) {
        console.error('[api/revise-article] Erreur :', err?.message || err);
        return res.status(500).json({ error: err?.message || 'Impossible de réviser le texte.' });
    }
}
