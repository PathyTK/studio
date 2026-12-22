// Team commands against the production database (DATABASE_URL), after `npm run build`:
//   npm run admin -- plan <email> <free|premium|ultra>   set a user's plan (after an "Upgrade Plan for user" email)
//   npm run admin -- user <email>                        plan, own API key, AI messages this month
//   npm run admin -- events [days]                        Ask AI pop-up choices over the last N days (default 30)
import { ensureSchema, pgDb } from './db.js';
import { PLAN_LABELS, Plan } from './email.js';

const [cmd, ...args] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url) { console.error('Set DATABASE_URL first.'); process.exit(1); }
const db = pgDb(url);

const month = `${new Date().toISOString().slice(0, 7)}-%`;
const findUser = async (email: string) =>
  (await db.query<{ id: number; email: string; name: string | null; plan: Plan; ai_key_hint: string | null }>(
    'SELECT id, email, name, plan, ai_key_hint FROM users WHERE email = $1', [email.trim().toLowerCase()]))[0];

try {
  await ensureSchema(db);
  if (cmd === 'plan' && args.length === 2) {
    const [email, plan] = args as [string, Plan];
    if (!(plan in PLAN_LABELS)) throw new Error(`Unknown plan "${plan}". Use free, premium or ultra.`);
    const u = await findUser(email);
    if (!u) throw new Error(`No account with the email ${email}.`);
    await db.query('UPDATE users SET plan = $1 WHERE id = $2', [plan, u.id]);
    console.log(`${u.email}: ${PLAN_LABELS[u.plan]} -> ${PLAN_LABELS[plan]}`);
  } else if (cmd === 'user' && args.length === 1) {
    const u = await findUser(args[0]);
    if (!u) throw new Error(`No account with the email ${args[0]}.`);
    const used = (await db.query<{ n: string | null }>('SELECT SUM(count) AS n FROM ai_usage WHERE user_id = $1 AND day LIKE $2', [u.id, month]))[0]?.n ?? 0;
    console.log(`${u.name ? `${u.name} <${u.email}>` : u.email} (account #${u.id})`);
    console.log(`Plan: ${PLAN_LABELS[u.plan]}`);
    console.log(`Own Claude API key: ${u.ai_key_hint ? `yes (…${u.ai_key_hint})` : 'no'}`);
    console.log(`AI messages on Pathy's key this month: ${used}`);
  } else if (cmd === 'events') {
    const days = Number(args[0] ?? 30);
    const rows = await db.query<{ name: string; clicks: string; people: string }>(
      `SELECT name, COUNT(*) AS clicks, COUNT(DISTINCT COALESCE(user_id::text, id::text)) AS people
       FROM ui_events WHERE created_at > now() - make_interval(days => $1) GROUP BY name ORDER BY name`, [days]);
    console.log(`Ask AI pop-up, last ${days} days (people = signed-in users counted once, guests per click):`);
    for (const r of rows) console.log(`  ${r.name.padEnd(16)} ${String(r.clicks).padStart(6)} clicks  ${String(r.people).padStart(6)} people`);
    if (!rows.length) console.log('  no clicks yet');
  } else {
    console.error('Usage: npm run admin -- plan <email> <free|premium|ultra> | user <email> | events [days]');
    process.exitCode = 1;
  }
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 1;
} finally {
  await db.close?.();
}
