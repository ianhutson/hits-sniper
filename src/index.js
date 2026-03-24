import 'dotenv/config';
import { getMatchupsFromMLB } from './mlbApi.js';
import { filterQualifyingMatchups } from './filter.js';
import { buildEmailHtml } from './template.js';
import { sendReport } from './mailer.js';
import { format, parse } from 'date-fns';

// ─── Parse optional --date=MM/DD/YYYY argument ───────────────────────────────
const dateArg = process.argv.find(a => a.startsWith('--date='));
const dateParam = dateArg ? dateArg.split('=')[1] : null;

const dateStr = dateParam
  ? format(parse(dateParam, 'MM/dd/yyyy', new Date()), 'MMMM d, yyyy')
  : format(new Date(), 'MMMM d, yyyy');

async function main() {
  console.log(`\n⚾  Baseball Matchup Report — ${dateStr}`);
  console.log('='.repeat(50));

  // 1. Fetch matchups from the MLB Stats API
  console.log('\n📡 Fetching matchups from MLB API...');
  const matchups = await getMatchupsFromMLB(dateParam);

  if (matchups.length === 0) {
    console.log('⚠️  No games with announced starters found. Exiting.');
    process.exit(0);
  }

  console.log(`   Found ${matchups.length} games with announced starters`);

  // 2. Filter for qualifying batters
  console.log('\n🔍 Filtering qualifying batters (≥10 PA, ≥.950 OPS vs pitcher)...');
  const qualifiers = await filterQualifyingMatchups(matchups);
  console.log(`   Found ${qualifiers.length} qualifying batter-pitcher matchup(s)`);

  // 3. Exit early if no results
  if (qualifiers.length === 0) {
    console.log('\n⚠️  No qualifying matchups found. Exiting.');
    process.exit(0);
  }

  // 4. Build HTML email
  const html = buildEmailHtml(qualifiers, dateStr);

  // 5. Send to recipient list
  const recipients = process.env.EMAIL_RECEIVER
    ? process.env.EMAIL_RECEIVER.split(',').map(e => e.trim())
    : [];

  if (recipients.length === 0) {
    console.log('\n⚠️  No recipients configured. Set EMAIL_RECEIVER in .env');
    process.exit(0);
  }

  console.log(`\n📧 Sending report to ${recipients.length} recipient(s)...`);
  await sendReport(html, recipients, dateStr);
  console.log('✅ Done!');
}

main().catch(err => {
  console.error('\n❌ Fatal error:', err.message);
  process.exit(1);
});