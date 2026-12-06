/* ASGARD public Crafty status proxy. Deploy as a Cloudflare Worker.
 * Secrets: CRAFTY_BASE_URL (e.g. https://crafty.example.com), CRAFTY_API_TOKEN.
 * Variables: ALLOWED_ORIGIN (your GitHub Pages origin, e.g. https://owner.github.io)
 * Never put the Crafty token in js/config.js or browser code. */
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '';
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    if (allowed && origin !== allowed) return new Response(JSON.stringify({ error: 'origin_not_allowed' }), { status: 403, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...headers, 'Access-Control-Allow-Origin': origin } });
    const url = new URL(request.url);
    if (url.pathname !== '/status' || request.method !== 'GET') return new Response('Not found', { status: 404 });
    if (!env.CRAFTY_BASE_URL || !env.CRAFTY_API_TOKEN) return Response.json({ error: 'worker_not_configured' }, { status: 503, headers });
    try {
      const base = env.CRAFTY_BASE_URL.replace(/\/$/, '');
      const upstream = await fetch(`${base}/api/v2/servers/status/`, {
        headers: { Authorization: `Bearer ${env.CRAFTY_API_TOKEN}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000)
      });
      if (!upstream.ok) return Response.json({ error: 'crafty_api_error', upstreamStatus: upstream.status }, { status: 502, headers });
      const payload = await upstream.json();
      const raw = Array.isArray(payload.data) ? payload.data : (Array.isArray(payload) ? payload : (payload.data && typeof payload.data === 'object' ? Object.values(payload.data) : [payload.data || payload]));
      const servers = raw.filter(Boolean).map((server) => ({
        id: server.id || server.server_id || '',
        name: server.server_name || server.name || 'ASGARD',
        running: server.running === true || server.running === 1 || server.running === 'true',
        online_players: Number(server.online_players ?? server.online ?? 0),
        max_players: Number(server.max_players ?? server.max ?? 0),
        cpu: Number(server.cpu ?? 0),
        mem: Number(server.mem ?? 0),
        version: String(server.version || '')
      }));
      const chosenId = env.CRAFTY_SERVER_ID || '';
      const server = servers.find((item) => item.id === chosenId) || servers[0] || { running: false, online_players: 0, max_players: 0 };
      return Response.json({ server, servers, checkedAt: Date.now() }, { headers: { ...headers, 'Access-Control-Allow-Origin': allowed || origin } });
    } catch (error) {
      return Response.json({ error: 'crafty_unreachable' }, { status: 502, headers: { ...headers, 'Access-Control-Allow-Origin': allowed || origin } });
    }
  }
};
