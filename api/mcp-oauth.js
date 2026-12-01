import crypto from 'node:crypto';
import {
    applyCorsAndSecurityHeaders,
    getMasterSecret,
    getOrigin,
    isAllowedRedirectUri,
    parseFormOrJsonBody,
    parseJsonBody,
    signToken,
    verifyMasterSecret,
    verifyPkceS256,
    verifyToken,
} from '../lib/mcp/auth.js';

const TRUSTED_AI_CALLBACK_HOSTS = new Set([
    'claude.ai',
    'www.claude.ai',
    'chatgpt.com',
    'chat.openai.com',
    'platform.openai.com',
    'localhost',
    '127.0.0.1',
]);

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function validateClientAndRedirect(clientId, redirectUri) {
    if (!redirectUri || !isAllowedRedirectUri(redirectUri)) {
        return { ok: false, error: 'redirect_uri invalide (HTTPS ou localhost requis).' };
    }
    if (!clientId) {
        return { ok: false, error: 'client_id manquant.' };
    }

    // Cas 1 : client issu de notre Dynamic Client Registration (/oauth/register)
    if (clientId.startsWith('bbm_cid.')) {
        const decoded = verifyToken(clientId, 'bbm_cid');
        if (!decoded || !Array.isArray(decoded.uris)) {
            return { ok: false, error: 'client_id invalide ou expiré. Relancez la connexion.' };
        }
        if (!decoded.uris.includes(redirectUri)) {
            return { ok: false, error: 'redirect_uri non enregistré pour ce client.' };
        }
        return { ok: true, clientName: decoded.name || 'Assistant IA' };
    }

    // Cas 2 : client statique connu (Claude / ChatGPT / localhost uniquement)
    try {
        const parsed = new URL(redirectUri);
        if (TRUSTED_AI_CALLBACK_HOSTS.has(parsed.hostname)) {
            return { ok: true, clientName: parsed.hostname };
        }
    } catch {
        // invalid
    }

    return { ok: false, error: 'Client OAuth non autorisé pour cette URL de redirection.' };
}

function renderAuthorizePage({
    clientName,
    clientId,
    redirectUri,
    state,
    codeChallenge,
    codeChallengeMethod,
    scope,
    resource,
    csrfToken,
    errorMessage = '',
}) {
    const safeHost = (() => {
        try {
            return new URL(redirectUri).hostname;
        } catch {
            return '';
        }
    })();

    return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Connexion MCP · BoomBooks Admin</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      background: #F6F7F9;
      color: #111111;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      border-radius: 8px;
      padding: 32px 28px;
      box-shadow: 0 8px 28px rgba(17, 17, 17, 0.06);
    }
    .brand {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 32px;
      font-weight: 700;
      color: #1877F2;
      letter-spacing: -0.02em;
      margin: 0 0 6px;
    }
    .badge {
      display: inline-block;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #D90429;
      margin-bottom: 14px;
    }
    h1 {
      font-family: 'EB Garamond', Georgia, serif;
      font-size: 26px;
      line-height: 1.2;
      margin: 0 0 10px;
      color: #111111;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #4B5563;
      margin: 0 0 18px;
    }
    .perms {
      background: #F9FAFB;
      border: 1px solid #E5E7EB;
      border-radius: 6px;
      padding: 12px 14px;
      margin-bottom: 20px;
      font-size: 13px;
      color: #374151;
    }
    .perms strong { color: #111111; }
    .perms ul { margin: 8px 0 0; padding-left: 18px; }
    .perms li { margin-bottom: 4px; }
    .error {
      background: #FEF2F2;
      border: 1px solid #FECACA;
      color: #B91C1C;
      padding: 10px 12px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 16px;
    }
    label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: #111111;
      margin-bottom: 6px;
    }
    input[type="password"] {
      width: 100%;
      padding: 11px 12px;
      border: 1px solid #D1D5DB;
      border-radius: 6px;
      font-size: 14px;
      font-family: inherit;
      outline: none;
      margin-bottom: 16px;
    }
    input[type="password"]:focus {
      border-color: #1877F2;
      box-shadow: 0 0 0 3px rgba(24, 119, 242, 0.14);
    }
    button {
      width: 100%;
      padding: 12px 16px;
      background: #1877F2;
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 700;
      font-family: inherit;
      cursor: pointer;
    }
    button:hover { background: #1463CC; }
    .note {
      margin-top: 14px;
      font-size: 12px;
      color: #6B7280;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">BoomBooks</div>
    <div class="badge">Accès Protégé MCP</div>
    <h1>Autoriser la connexion de votre assistant IA</h1>
    <p>
      <strong>${escapeHtml(clientName)}</strong>${safeHost ? ` (${escapeHtml(safeHost)})` : ''} demande l'accès à votre studio de publication BoomBooks.
    </p>
    <div class="perms">
      <strong>Permissions accordées :</strong>
      <ul>
        <li>Créer, modifier et publier des articles sur BoomBooks.online</li>
        <li>Téléverser des images de couverture</li>
        <li>Gérer les brouillons et supprimer des articles</li>
      </ul>
    </div>
    ${errorMessage ? `<div class="error">${escapeHtml(errorMessage)}</div>` : ''}
    <form method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
      <input type="hidden" name="resource" value="${escapeHtml(resource)}" />
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}" />
      <label for="mcp_secret">Clé secrète BoomBooks MCP</label>
      <input id="mcp_secret" name="mcp_secret" type="password" required autocomplete="current-password" placeholder="Entrez votre clé secrète admin..." />
      <button type="submit">Autoriser la connexion</button>
    </form>
    <div class="note">Accès réservé exclusivement au propriétaire de BoomBooks.</div>
  </div>
</body>
</html>`;
}

function handleProtectedResource(req, res) {
    const origin = getOrigin(req);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json({
        resource: `${origin}/mcp`,
        authorization_servers: [origin],
        scopes_supported: ['articles:write'],
        bearer_methods_supported: ['header'],
        resource_name: 'BoomBooks Media CMS MCP',
    });
}

function handleAuthServerMetadata(req, res) {
    const origin = getOrigin(req);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json({
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
        scopes_supported: ['articles:write'],
    });
}

async function handleRegister(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return res.status(405).json({ error: 'method_not_allowed' });
    }
    if (!getMasterSecret()) {
        return res.status(503).json({
            error: 'server_not_configured',
            error_description: 'BOOMBOOKS_MCP_TOKEN manquant sur le serveur.',
        });
    }

    let body;
    try {
        body = (await parseJsonBody(req)) || {};
    } catch {
        return res.status(400).json({ error: 'invalid_client_metadata', error_description: 'JSON invalide.' });
    }

    const rawUris = Array.isArray(body.redirect_uris) ? body.redirect_uris : [];
    const redirectUris = rawUris.map((u) => String(u || '').trim()).filter((u) => isAllowedRedirectUri(u));
    if (redirectUris.length === 0) {
        return res.status(400).json({
            error: 'invalid_redirect_uri',
            error_description: 'Au moins une redirect_uri HTTPS ou localhost valide est requise.',
        });
    }

    const clientName = String(body.client_name || 'Assistant IA').trim().slice(0, 80);
    const clientId = signToken(
        'bbm_cid',
        {
            id: crypto.randomBytes(8).toString('hex'),
            name: clientName,
            uris: redirectUris.slice(0, 8),
        },
        365 * 24 * 3600
    );

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(201).json({
        client_id: clientId,
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name: clientName,
        redirect_uris: redirectUris.slice(0, 8),
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
    });
}

async function handleAuthorize(req, res) {
    if (!getMasterSecret()) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        return res.status(503).send('Serveur MCP non configuré : ajoutez BOOMBOOKS_MCP_TOKEN dans Vercel.');
    }

    if (req.method === 'GET') {
        const q = req.query || {};
        const clientId = String(q.client_id || '').trim();
        const redirectUri = String(q.redirect_uri || '').trim();
        const responseType = String(q.response_type || 'code').trim();
        const state = String(q.state || '');
        const codeChallenge = String(q.code_challenge || '').trim();
        const codeChallengeMethod = String(q.code_challenge_method || 'S256').trim();
        const scope = String(q.scope || 'articles:write').trim();
        const resource = String(q.resource || '').trim();

        if (responseType !== 'code') {
            return res.status(400).send('response_type non supporté (seul "code" est accepté).');
        }
        if (!codeChallenge || codeChallengeMethod !== 'S256') {
            return res.status(400).send('PKCE S256 obligatoire (code_challenge manquant).');
        }

        const check = validateClientAndRedirect(clientId, redirectUri);
        if (!check.ok) {
            return res.status(400).send(check.error);
        }

        const csrfToken = signToken(
            'bbm_csrf',
            { cid: clientId, ru: redirectUri, cc: codeChallenge },
            15 * 60
        );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(
            renderAuthorizePage({
                clientName: check.clientName,
                clientId,
                redirectUri,
                state,
                codeChallenge,
                codeChallengeMethod,
                scope,
                resource,
                csrfToken,
            })
        );
    }

    if (req.method === 'POST') {
        const body = await parseFormOrJsonBody(req);
        const clientId = String(body.client_id || '').trim();
        const redirectUri = String(body.redirect_uri || '').trim();
        const state = String(body.state || '');
        const codeChallenge = String(body.code_challenge || '').trim();
        const codeChallengeMethod = String(body.code_challenge_method || 'S256').trim();
        const scope = String(body.scope || 'articles:write').trim();
        const resource = String(body.resource || '').trim();
        const csrfToken = String(body.csrf_token || '').trim();
        const submittedSecret = String(body.mcp_secret || '');

        const check = validateClientAndRedirect(clientId, redirectUri);
        if (!check.ok) {
            return res.status(400).send(check.error);
        }

        const csrf = verifyToken(csrfToken, 'bbm_csrf');
        if (!csrf || csrf.cid !== clientId || csrf.ru !== redirectUri || csrf.cc !== codeChallenge) {
            const freshCsrf = signToken('bbm_csrf', { cid: clientId, ru: redirectUri, cc: codeChallenge }, 15 * 60);
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.status(400).send(
                renderAuthorizePage({
                    clientName: check.clientName,
                    clientId,
                    redirectUri,
                    state,
                    codeChallenge,
                    codeChallengeMethod,
                    scope,
                    resource,
                    csrfToken: freshCsrf,
                    errorMessage: 'Session d’autorisation expirée. Réessayez.',
                })
            );
        }

        if (!verifyMasterSecret(submittedSecret)) {
            const freshCsrf = signToken('bbm_csrf', { cid: clientId, ru: redirectUri, cc: codeChallenge }, 15 * 60);
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.status(401).send(
                renderAuthorizePage({
                    clientName: check.clientName,
                    clientId,
                    redirectUri,
                    state,
                    codeChallenge,
                    codeChallengeMethod,
                    scope,
                    resource,
                    csrfToken: freshCsrf,
                    errorMessage: 'Clé secrète invalide. Vérifiez BOOMBOOKS_MCP_TOKEN.',
                })
            );
        }

        const authCode = signToken(
            'bbm_code',
            {
                cid: clientId,
                ru: redirectUri,
                cc: codeChallenge,
                scope: 'articles:write',
                aud: resource || `${getOrigin(req)}/mcp`,
                jti: crypto.randomBytes(8).toString('hex'),
            },
            5 * 60
        );

        const target = new URL(redirectUri);
        target.searchParams.set('code', authCode);
        if (state) target.searchParams.set('state', state);

        res.setHeader('Location', target.toString());
        return res.status(302).end();
    }

    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(405).end();
}

async function handleToken(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return res.status(405).json({ error: 'method_not_allowed' });
    }
    if (!getMasterSecret()) {
        return res.status(503).json({ error: 'server_error', error_description: 'BOOMBOOKS_MCP_TOKEN manquant.' });
    }

    let body;
    try {
        body = await parseFormOrJsonBody(req);
    } catch {
        return res.status(400).json({ error: 'invalid_request', error_description: 'Corps de requête invalide.' });
    }

    const grantType = String(body.grant_type || '').trim();
    const accessTtl = 30 * 24 * 3600; // 30 jours
    const refreshTtl = 180 * 24 * 3600; // 180 jours

    if (grantType === 'authorization_code') {
        const code = String(body.code || '').trim();
        const redirectUri = String(body.redirect_uri || '').trim();
        const codeVerifier = String(body.code_verifier || '').trim();
        const clientId = String(body.client_id || '').trim();

        const payload = verifyToken(code, 'bbm_code');
        if (!payload) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Code d’autorisation invalide ou expiré.' });
        }
        if (redirectUri && payload.ru !== redirectUri) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'redirect_uri ne correspond pas.' });
        }
        if (clientId && payload.cid !== clientId) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'client_id ne correspond pas.' });
        }
        if (!verifyPkceS256(codeVerifier, payload.cc)) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Vérification PKCE S256 échouée.' });
        }

        const accessToken = signToken(
            'bbm_at',
            { cid: payload.cid, scope: 'articles:write', aud: payload.aud },
            accessTtl
        );
        const refreshToken = signToken(
            'bbm_rt',
            { cid: payload.cid, scope: 'articles:write', aud: payload.aud },
            refreshTtl
        );

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.status(200).json({
            access_token: accessToken,
            token_type: 'Bearer',
            expires_in: accessTtl,
            refresh_token: refreshToken,
            scope: 'articles:write',
        });
    }

    if (grantType === 'refresh_token') {
        const refreshToken = String(body.refresh_token || '').trim();
        const payload = verifyToken(refreshToken, 'bbm_rt');
        if (!payload) {
            return res.status(400).json({ error: 'invalid_grant', error_description: 'Refresh token invalide ou expiré.' });
        }

        const nextAccessToken = signToken(
            'bbm_at',
            { cid: payload.cid, scope: 'articles:write', aud: payload.aud },
            accessTtl
        );
        const nextRefreshToken = signToken(
            'bbm_rt',
            { cid: payload.cid, scope: 'articles:write', aud: payload.aud },
            refreshTtl
        );

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.status(200).json({
            access_token: nextAccessToken,
            token_type: 'Bearer',
            expires_in: accessTtl,
            refresh_token: nextRefreshToken,
            scope: 'articles:write',
        });
    }

    return res.status(400).json({
        error: 'unsupported_grant_type',
        error_description: 'grant_type supportés : authorization_code, refresh_token.',
    });
}

export default async function handler(req, res) {
    applyCorsAndSecurityHeaders(res);

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const action = String(Array.isArray(req.query?.action) ? req.query.action[0] : req.query?.action || '').trim();

    try {
        switch (action) {
            case 'protected-resource':
                return handleProtectedResource(req, res);
            case 'auth-server':
                return handleAuthServerMetadata(req, res);
            case 'register':
                return await handleRegister(req, res);
            case 'authorize':
                return await handleAuthorize(req, res);
            case 'token':
                return await handleToken(req, res);
            default:
                return res.status(404).json({ error: 'not_found' });
        }
    } catch (err) {
        console.error(`[api/mcp-oauth] Erreur action=${action} :`, err?.message || err);
        return res.status(500).json({ error: 'server_error', error_description: 'Erreur interne OAuth MCP.' });
    }
}
