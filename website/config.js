// JIKO website config — one value, set per deployment. No keys here, ever.
// No login in this product (locked scope): the demo talks straight to the
// gateway, which rate-limits and proxies to the brain.
window.JIKO_CONFIG = {
    // Go gateway origin, e.g. 'https://jiko-gateway.onrender.com'.
    // Empty = local gateway on localhost:8080 during development, and
    // honest local replies anywhere else. Chat: POST {apiBase}/v1/chat
    apiBase: 'https://jiko-gateway.onrender.com'
};
