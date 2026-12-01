import { createClient } from '@supabase/supabase-js';

let cachedAdminClient = null;

export function getSupabaseAdmin() {
    if (cachedAdminClient) return cachedAdminClient;

    const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const serviceRoleKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

    if (!url) {
        throw new Error('Variable SUPABASE_URL (ou VITE_SUPABASE_URL) manquante dans Vercel.');
    }
    if (!serviceRoleKey) {
        throw new Error(
            'Variable SUPABASE_SERVICE_ROLE_KEY manquante dans Vercel. Ajoutez la clé service_role (Settings > API sur Supabase) dans les variables d’environnement Vercel.'
        );
    }

    cachedAdminClient = createClient(url, serviceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    });
    return cachedAdminClient;
}
