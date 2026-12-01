import {
    applyCorsAndSecurityHeaders,
    authenticateMcpRequest,
    parseJsonBody,
    sendUnauthorized,
} from '../lib/mcp/auth.js';
import {
    callTool,
    EDITORIAL_GUIDE_MD,
    getPromptResult,
    PROMPTS_LIST,
    RESOURCES_LIST,
    TOOLS_LIST,
} from '../lib/mcp/tools.js';

const SERVER_INFO = {
    name: 'boombooks-cms-mcp',
    version: '1.0.0',
};

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
    '2025-11-25',
    '2025-06-18',
    '2025-03-26',
    '2024-11-05',
]);

const SERVER_INSTRUCTIONS = [
    'Serveur MCP officiel du CMS BoomBooks Media (https://www.boombooks.online).',
    'Vous disposez de toutes les permissions pour créer, nettoyer, mettre à jour, publier, dépublier, illustrer et supprimer des articles directement sur BoomBooks.',
    'Règles éditoriales importantes : français clair, structure Markdown (##, >, -), aucun tiret cadratin (—), catégories "batisseurs" ou "histoire", placements accueil "hero", "side" ou "grid".',
    'Pour un post brut Facebook/Telegram, vous pouvez le passer directement dans create_article via raw_facebook_post ou le pré-nettoyer avec clean_facebook_post.',
].join(' ');

function jsonRpcResult(id, result) {
    return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message, data) {
    return {
        jsonrpc: '2.0',
        id: id ?? null,
        error: {
            code,
            message,
            ...(data !== undefined ? { data } : {}),
        },
    };
}

async function handleJsonRpcMessage(msg) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
        return jsonRpcError(msg?.id ?? null, -32600, 'Requête JSON-RPC 2.0 invalide.');
    }

    const isNotification = msg.id === undefined;
    const { id, method, params = {} } = msg;

    // Notifications (aucune réponse JSON-RPC attendue)
    if (isNotification || method.startsWith('notifications/')) {
        return null;
    }

    try {
        switch (method) {
            case 'initialize': {
                const requestedVersion = String(params?.protocolVersion || '').trim();
                const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requestedVersion)
                    ? requestedVersion
                    : '2025-03-26';
                return jsonRpcResult(id, {
                    protocolVersion,
                    capabilities: {
                        tools: { listChanged: false },
                        resources: { subscribe: false, listChanged: false },
                        prompts: { listChanged: false },
                    },
                    serverInfo: SERVER_INFO,
                    instructions: SERVER_INSTRUCTIONS,
                });
            }

            case 'ping':
                return jsonRpcResult(id, {});

            case 'tools/list':
                return jsonRpcResult(id, { tools: TOOLS_LIST });

            case 'tools/call': {
                const toolName = String(params?.name || '').trim();
                const toolArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
                if (!toolName) {
                    return jsonRpcError(id, -32602, 'Paramètre "name" manquant pour tools/call.');
                }
                try {
                    const out = await callTool(toolName, toolArgs);
                    return jsonRpcResult(id, {
                        content: [{ type: 'text', text: out.text }],
                        ...(out.structured ? { structuredContent: out.structured } : {}),
                        isError: false,
                    });
                } catch (toolErr) {
                    return jsonRpcResult(id, {
                        content: [{ type: 'text', text: `Erreur : ${toolErr?.message || String(toolErr)}` }],
                        isError: true,
                    });
                }
            }

            case 'resources/list':
                return jsonRpcResult(id, { resources: RESOURCES_LIST });

            case 'resources/templates/list':
                return jsonRpcResult(id, { resourceTemplates: [] });

            case 'resources/read': {
                const uri = String(params?.uri || '').trim();
                if (uri !== 'boombooks://editorial-guide') {
                    return jsonRpcError(id, -32002, `Ressource introuvable : ${uri}`);
                }
                return jsonRpcResult(id, {
                    contents: [
                        {
                            uri: 'boombooks://editorial-guide',
                            mimeType: 'text/markdown',
                            text: EDITORIAL_GUIDE_MD,
                        },
                    ],
                });
            }

            case 'prompts/list':
                return jsonRpcResult(id, { prompts: PROMPTS_LIST });

            case 'prompts/get': {
                const promptName = String(params?.name || '').trim();
                const promptArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
                const result = getPromptResult(promptName, promptArgs);
                return jsonRpcResult(id, result);
            }

            default:
                return jsonRpcError(id, -32601, `Méthode MCP non supportée : ${method}`);
        }
    } catch (err) {
        console.error(`[api/mcp] Erreur méthode ${method} :`, err?.message || err);
        return jsonRpcError(id, -32603, err?.message || 'Erreur interne du serveur MCP BoomBooks.');
    }
}

export default async function handler(req, res) {
    applyCorsAndSecurityHeaders(res);

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    // Authentification obligatoire sur toutes les méthodes (GET, POST, DELETE)
    const auth = authenticateMcpRequest(req);
    if (!auth.ok) {
        if (auth.status === 503) {
            return res.status(503).json({
                error: 'server_not_configured',
                error_description: auth.error,
            });
        }
        return sendUnauthorized(req, res, auth.error);
    }

    if (req.method === 'GET') {
        // Conformément à la spécification MCP Streamable HTTP :
        // 405 indique au client que le serveur fonctionne en POST sans flux SSE persistant.
        res.setHeader('Allow', 'POST, DELETE, OPTIONS');
        return res.status(405).json({
            error: 'method_not_allowed',
            error_description: 'Utilisez POST (JSON-RPC 2.0) sur cet endpoint MCP Streamable HTTP.',
        });
    }

    if (req.method === 'DELETE') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST, DELETE, OPTIONS');
        return res.status(405).json({ error: 'method_not_allowed' });
    }

    let payload;
    try {
        payload = await parseJsonBody(req);
    } catch (err) {
        return res.status(400).json(jsonRpcError(null, -32700, `JSON invalide : ${err?.message || ''}`));
    }

    if (!payload) {
        return res.status(400).json(jsonRpcError(null, -32600, 'Corps JSON-RPC vide.'));
    }

    // Batch JSON-RPC 2.0
    if (Array.isArray(payload)) {
        if (payload.length === 0) {
            return res.status(400).json(jsonRpcError(null, -32600, 'Batch JSON-RPC vide.'));
        }
        const results = await Promise.all(payload.map((item) => handleJsonRpcMessage(item)));
        const responses = results.filter((r) => r !== null);
        if (responses.length === 0) {
            return res.status(202).end();
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.status(200).json(responses);
    }

    // Message unique JSON-RPC 2.0
    const response = await handleJsonRpcMessage(payload);
    if (response === null) {
        return res.status(202).end();
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json(response);
}
