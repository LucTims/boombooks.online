import crypto from 'node:crypto';

export const BASE_URL = 'https://www.boombooks.online';
const MIN_SECRET_LENGTH = 24;

export function getMasterSecret() {
    const secret = String(process.env.BOOMBOOKS_MCP_TOKEN || '').trim();
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
        return null;
    }
    return secret;
}

export function getOrigin(req) {
    const rawHost = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
    const host = String(rawHost).split(',')[0].trim();
    if (!host) return BASE_URL;
    if (host.endsWith('boombooks.online')) return BASE_URL;
    const rawProto = req.headers?.['x-forwarded-proto'] || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
    const proto = String(rawProto).split(',')[0].trim();
    return `${proto}://${host}`;
}

function sha256Buffer(value) {
    return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

export function verifyMasterSecret(candidate) {
    const secret = getMasterSecret();
    if (!secret || !candidate) return false;
    const a = sha256Buffer(secret);
    const b = sha256Buffer(String(candidate).trim());
    return crypto.timingSafeEqual(a, b);
}

function hmacSign(prefix, payloadB64, secret) {
    return crypto
        .createHmac('sha256', secret)
        .update(`${prefix}.${payloadB64}`, 'utf8')
        .digest('base64url');
}

export function signToken(prefix, payload, ttlSeconds) {
    const secret = getMasterSecret();
    if (!secret) throw new Error('BOOMBOOKS_MCP_TOKEN manquant ou trop court.');
    const now = Math.floor(Date.now() / 1000);
    const fullPayload = {
        ...payload,
        iat: now,
        ...(ttlSeconds ? { exp: now + ttlSeconds } : {}),
    };
    const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
    const sig = hmacSign(prefix, encoded, secret);
    return `${prefix}.${encoded}.${sig}`;
}

export function verifyToken(token, expectedPrefix) {
    const secret = getMasterSecret();
    if (!secret || typeof token !== 'string') return null;

    const parts = token.trim().split('.');
    if (parts.length !== 3) return null;
    const [prefix, encoded, sig] = parts;
    if (prefix !== expectedPrefix || !encoded || !sig) return null;

    const expectedSig = hmacSign(prefix, encoded, secret);
    const a = sha256Buffer(sig);
    const b = sha256Buffer(expectedSig);
    if (!crypto.timingSafeEqual(a, b)) return null;

    try {
        const json = Buffer.from(encoded, 'base64url').toString('utf8');
        const payload = JSON.parse(json);
        const now = Math.floor(Date.now() / 1000);
        if (payload.exp && now > Number(payload.exp)) {
            return null;
        }
        return payload;
    } catch {
        return null;
    }
}

export function verifyPkceS256(codeVerifier, codeChallenge) {
    if (!codeVerifier || !codeChallenge) return false;
    const computed = crypto.createHash('sha256').update(String(codeVerifier), 'utf8').digest('base64url');
    return crypto.timingSafeEqual(sha256Buffer(computed), sha256Buffer(String(codeChallenge)));
}

export function isAllowedRedirectUri(uri) {
    try {
        const parsed = new URL(String(uri || ''));
        if (parsed.protocol === 'https:') return true;
        if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
            return true;
        }
        return false;
    } catch {
        return false;
    }
}

export function extractPresentedToken(req) {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    if (authHeader && typeof authHeader === 'string') {
        const match = authHeader.match(/^Bearer\s+(.+)$/i);
        if (match && match[1]) {
            return match[1].trim();
        }
    }
    const apiKeyHeader = req.headers?.['x-api-key'] || req.headers?.['X-API-Key'];
    if (apiKeyHeader && typeof apiKeyHeader === 'string' && apiKeyHeader.trim()) {
        return apiKeyHeader.trim();
    }
    return null;
}

/**
 * Authentifie une requête MCP :
 * 1) Token direct BOOMBOOKS_MCP_TOKEN (Bearer ou X-API-Key)
 * 2) Access Token OAuth 2.1 signé (`bbm_at.<payload>.<hmac>`)
 */
export function authenticateMcpRequest(req) {
    if (!getMasterSecret()) {
        return {
            ok: false,
            status: 503,
            error: 'Le serveur MCP BoomBooks est verrouillé : configurez BOOMBOOKS_MCP_TOKEN (24+ caractères) dans Vercel.',
        };
    }

    const token = extractPresentedToken(req);
    if (!token) {
        return {
            ok: false,
            status: 401,
            error: 'Authentification requise pour accéder au serveur MCP BoomBooks.',
        };
    }

    if (verifyMasterSecret(token)) {
        return { ok: true, mode: 'api_key', subject: 'boombooks-owner' };
    }

    const oauthPayload = verifyToken(token, 'bbm_at');
    if (oauthPayload && oauthPayload.scope === 'articles:write') {
        return { ok: true, mode: 'oauth', subject: oauthPayload.cid || 'oauth-client' };
    }

    return {
        ok: false,
        status: 401,
        error: 'Token invalide ou expiré. Reconnectez votre assistant avec la clé secrète BoomBooks.',
    };
}

export function applyCorsAndSecurityHeaders(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Accept, Authorization, X-API-Key, Mcp-Session-Id, MCP-Protocol-Version'
    );
    res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('X-Content-Type-Options', 'nosniff');
}

export function sendUnauthorized(req, res, message) {
    const origin = getOrigin(req);
    const metadataUrl = `${origin}/.well-known/oauth-protected-resource`;
    res.setHeader(
        'WWW-Authenticate',
        `Bearer realm="BoomBooks MCP", resource_metadata="${metadataUrl}", scope="articles:write"`
    );
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(401).json({
        error: 'unauthorized',
        error_description: message || 'Authentification requise.',
    });
}

export async function readRawBody(req) {
    if (typeof req.body === 'string') return req.body;
    if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
    if (req.body && typeof req.body === 'object') return null; // déjà parsé par Vercel

    const chunks = [];
    let total = 0;
    const maxBytes = 4.5 * 1024 * 1024;
    for await (const chunk of req) {
        total += chunk.length;
        if (total > maxBytes) {
            throw new Error('Requête trop volumineuse (max 4,5 Mo).');
        }
        chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString('utf8');
}

export async function parseJsonBody(req) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body;
    }
    const raw = await readRawBody(req);
    if (!raw || !raw.trim()) return null;
    return JSON.parse(raw);
}

export async function parseFormOrJsonBody(req) {
    const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body;
    }
    const raw = await readRawBody(req);
    if (!raw || !raw.trim()) return {};
    if (contentType.includes('application/json')) {
        return JSON.parse(raw);
    }
    const params = new URLSearchParams(raw);
    const obj = {};
    for (const [k, v] of params.entries()) {
        obj[k] = v;
    }
    return obj;
}
