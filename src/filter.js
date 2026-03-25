import { getRosterFromMLB, getBatterVsPitcherStats } from "./mlbApi.js";

const MIN_PA = parseInt(process.env.MIN_PA || "10", 10);
const MIN_OPS = parseFloat(process.env.MIN_OPS || "0.950");
const CONCURRENCY = parseInt(process.env.CONCURRENCY || "5", 10);

async function pLimit(tasks, limit) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < tasks.length) {
      const i = index++;
      try {
        results[i] = await tasks[i]();
      } catch (err) {
        console.error(`      ❌ Task ${i} threw: ${err.message}`);
        results[i] = null;
      }
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, worker);
  await Promise.all(workers);
  return results;
}

export async function filterQualifyingMatchups(matchups) {
  const qualifiers = [];

  for (const game of matchups) {
    console.log(`\n   🎮 ${game.awayTeam} @ ${game.homeTeam}`);
    console.log(`      Away starter: ${game.awayPitcher.name}`);
    console.log(`      Home starter: ${game.homePitcher.name}`);

    const checks = [
      {
        batterTeamId: game.homeTeamId,
        batterTeamName: game.homeTeam,
        pitcher: game.awayPitcher,
      },
      {
        batterTeamId: game.awayTeamId,
        batterTeamName: game.awayTeam,
        pitcher: game.homePitcher,
      },
    ];

    for (const { batterTeamId, batterTeamName, pitcher } of checks) {
      console.log(
        `      Checking ${batterTeamName} batters vs ${pitcher.name}...`,
      );
      const batters = await getRosterFromMLB(batterTeamId);
      console.log(
        `      Found ${batters.length} position players — checking ${CONCURRENCY} at a time`,
      );

      const tasks = batters.map((batter) => async () => {
        console.log(`         🔍 ${batter.name} vs ${pitcher.name}...`);
        const splits = await getBatterVsPitcherStats(
          batter.mlbId,
          pitcher.mlbId,
        );

        if (!splits) {
          console.log(`         ➖ ${batter.name}: no data`);
          return null;
        }

        console.log(
          `         ${batter.name}: ${splits.pa} PA, ${splits.ops.toFixed(3)} OPS`,
        );

        if (splits.pa >= MIN_PA && splits.ops >= MIN_OPS) {
          return { batter, splits };
        }
        return null;
      });

      const results = await pLimit(tasks, CONCURRENCY);

      for (const result of results) {
        if (!result) continue;
        const { batter, splits } = result;
        console.log(
          `      ✅ ${batter.name}: ${splits.pa} PA, ${splits.ops.toFixed(3)} OPS vs ${pitcher.name}`,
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

  qualifiers.sort((a, b) => b.splits.ops - a.splits.ops);
  return qualifiers;
}
