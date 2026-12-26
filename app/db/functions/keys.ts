// Supabase Edge Function. Gives the website its database password and signing secret,
// but only to the production deployment of the one Vercel project named below.
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6';
import postgres from 'npm:postgres@3';

const TEAM = 'bridgely1';
const PROJECT = 'prj_Z6nOqDBZ8TnalesYCEJwbdmq8DlB';
const issuer = `https://oidc.vercel.com/${TEAM}`;
const signers = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks`));
const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false, idle_timeout: 10 });

Deno.serve(async (request) => {
  const headers = { 'cache-control': 'no-store' };
  try {
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
    const { payload } = await jwtVerify(token, signers, { issuer, audience: `https://vercel.com/${TEAM}` });
    if (payload.project_id !== PROJECT || payload.environment !== 'production') throw new Error('wrong project');
  } catch {
    return new Response('Not allowed', { status: 401, headers });
  }
  const rows = await sql`select name, value from waivnest_keys.keys`;
  return Response.json(Object.fromEntries(rows.map((r) => [r.name, r.value])), { headers });
});
