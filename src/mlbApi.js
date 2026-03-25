let playerIdMap = null;

export async function getMatchupsFromMLB(dateStr) {
  const date = dateStr || getTodayString();
  const url =
    `https://statsapi.mlb.com/api/v1/schedule` +
    `?sportId=1&date=${date}&hydrate=probablePitcher,team`;

  console.log(`   MLB API: fetching schedule for ${date}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MLB API responded with ${res.status}`);

  const data = await res.json();
  const games = data.dates?.[0]?.games ?? [];

  if (games.length === 0) {
    console.log(`   No games found for ${date}`);
    return [];
  }

  const matchups = [];

  for (const game of games) {
    const away = game.teams.away;
    const home = game.teams.home;
    const awayPitcher = away.probablePitcher;
    const homePitcher = home.probablePitcher;

    if (!awayPitcher || !homePitcher) {
      console.log(
        `   ⚠️  Skipping ${away.team.name} @ ${home.team.name} — starters not announced`,
      );
      continue;
    }

    matchups.push({
      awayTeam: away.team.name,
      awayTeamId: away.team.id,
      homeTeam: home.team.name,
      homeTeamId: home.team.id,
      awayPitcher: {
        name: awayPitcher.fullName,
        mlbId: awayPitcher.id,
        team: away.team.name,
        teamId: away.team.id,
      },
      homePitcher: {
        name: homePitcher.fullName,
        mlbId: homePitcher.id,
        team: home.team.name,
        teamId: home.team.id,
      },
    });
  }

  console.log(`   Found ${matchups.length} games with announced starters`);
  return matchups;
}

export async function getRosterFromMLB(teamId) {
  const url = `https://statsapi.mlb.com/api/v1/teams/${teamId}/roster?rosterType=active`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`MLB API roster request failed: ${res.status}`);

  const data = await res.json();
  return (data.roster ?? [])
    .filter((p) => p.position?.type !== "Pitcher")
    .map((p) => ({
      name: p.person.fullName,
      mlbId: p.person.id,
    }));
}

export async function getBatterVsPitcherStats(batterMlbId, pitcherMlbId) {
  const url =
    `https://statsapi.mlb.com/api/v1/people/${batterMlbId}/stats` +
    `?stats=vsPlayer&opposingPlayerId=${pitcherMlbId}&group=hitting&sportId=1`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;

    const data = await res.json();
    const splits = data.stats?.[0]?.splits;
    if (!splits || splits.length === 0) return null;

    const career = splits.find((s) => !s.season) ?? splits[splits.length - 1];
    const stat = career?.stat;
    if (!stat) return null;

    const pa = stat.plateAppearances ?? 0;
    const obp = parseFloat(stat.obp) || 0;
    const slg = parseFloat(stat.slg) || 0;
    const ops = obp + slg;

    return { pa, ops: parseFloat(ops.toFixed(3)) };
  } catch {
    return null;
  }
}

function getTodayString() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}
