// JIKO website config — edit these values per environment.
// No real keys in this file, ever. The Supabase anon key is a public
// client key (safe to ship once Row Level Security is on), but it is
// still filled in per deployment, not committed with a real project.
//
// Env equivalents (for a future build step / hosting env vars):
//   JIKO_API_BASE          -> apiBase          e.g. https://api.jiko.example
//   SUPABASE_URL           -> supabaseUrl      e.g. https://<ref>.supabase.co
//   SUPABASE_ANON_KEY      -> supabaseAnonKey  (public anon key only,
//                                               NEVER the service_role key)
window.JIKO_CONFIG = {
    // Go gateway (login, rate-limit, chat). Local dev default.
    // Chat endpoint used by demo.js: POST {apiBase}/v1/chat
    apiBase: 'http://localhost:8080',
    // Supabase project for Google OAuth. Leave empty = demo build:
    // the login button then honestly says sign-in is not connected.
    supabaseUrl: '',
    supabaseAnonKey: ''
};
