import { getRosterFromMLB, getBBRefHref } from './mlbApi.js';
import { getBatterVsPitcherSplits } from './scraper.js';

const MIN_PA = parseInt(process.env.MIN_PA || '10', 10);
const MIN_OPS = parseFloat(process.env.MIN_OPS || '0.950');

export async function filterQualifyingMatchups(matchups) {
  const qualifiers = [];

  for (const game of matchups) {
    console.log(`\n   🎮 ${game.awayTeam} @ ${game.homeTeam}`);
    console.log(`      Away starter: ${game.awayPitcher.name}`);
    console.log(`      Home starter: ${game.homePitcher.name}`);

    const [awayPitcherHref, homePitcherHref] = await Promise.all([
      getBBRefHref(game.awayPitcher.mlbId),
      getBBRefHref(game.homePitcher.mlbId),
    ]);

    const checks = [
      {
        batterTeamId: game.homeTeamId,
        batterTeamName: game.homeTeam,
        pitcher: { ...game.awayPitcher, href: awayPitcherHref },
      },
      {
        batterTeamId: game.awayTeamId,
        batterTeamName: game.awayTeam,
        pitcher: { ...game.homePitcher, href: homePitcherHref },
      },
    ];

    for (const { batterTeamId, batterTeamName, pitcher } of checks) {
      if (!pitcher.href) {
        console.warn(`      ⚠️  Could not resolve BBRef ID for ${pitcher.name}, skipping`);
        continue;
      }

      console.log(`      Checking ${batterTeamName} batters vs ${pitcher.name}...`);
      const batters = await getRosterFromMLB(batterTeamId);
      console.log(`      Found ${batters.length} position players`);

      for (const batter of batters) {
        const batterHref = await getBBRefHref(batter.mlbId);
        if (!batterHref) continue;

        const splits = await getBatterVsPitcherSplits(batterHref, pitcher.href);
        if (!splits) continue;

        if (splits.pa >= MIN_PA && splits.ops >= MIN_OPS) {
          console.log(
            `      ✅ ${batter.name}: ${splits.pa} PA, ${splits.ops.toFixed(3)} OPS vs ${pitcher.name}`
          );
          qualifiers.push({
            batter: { name: batter.name, team: batterTeamName },
            pitcher: { name: pitcher.name },
            game,
            splits,
          });
        }
      }
    }
  }

  qualifiers.sort((a, b) => b.splits.ops - a.splits.ops);
  return qualifiers;
}