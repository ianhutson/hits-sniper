/**
 * Fetches today's schedule and probable pitchers from the free MLB Stats API.
 */

// Cache the player ID map so we only download it once per run
let playerIdMap = null;

async function getPlayerIdMap() {
  if (playerIdMap) return playerIdMap;

  console.log('   📋 Loading player ID crosswalk...');

  // Smart Fantasy Baseball maintains a current, single-file MLBAM→BBRef crosswalk
  const url = 'https://www.smartfantasybaseball.com/PLAYERIDMAPCSV';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch player register: ${res.status}`);

  const text = await res.text();
  const lines = text.split('\n');
  const headers = lines[0].split(',');

  const mlbIdx = headers.findIndex(h => h.trim().toUpperCase() === 'MLBID');
  const bbrefIdx = headers.findIndex(h => h.trim().toUpperCase() === 'BREFID');

  playerIdMap = new Map();
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    const mlbId = cols[mlbIdx]?.trim();
    const bbrefId = cols[bbrefIdx]?.trim();
    if (mlbId && bbrefId && mlbId !== '0' && mlbId !== '') {
      playerIdMap.set(mlbId, bbrefId);
    }
  }

  console.log(`   Loaded ${playerIdMap.size} player mappings`);
  return playerIdMap;
}
export async function getBBRefHref(mlbId) {
  const map = await getPlayerIdMap();
  const bbrefId = map.get(String(mlbId));
  if (!bbrefId) return null;
  return `/players/${bbrefId[0]}/${bbrefId}.shtml`;
}

export async function getMatchupsFromMLB(dateStr) {
  const date = dateStr || getTodayString();
  const url =
    `https://statsapi.mlb.com/api/v1/schedule` +
    `?sportId=1&date=${date}&hydrate=probablePitcher`;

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
      console.log(`   ⚠️  Skipping ${away.team.name} @ ${home.team.name} — starters not announced`);
      continue;
    }

    matchups.push({
      awayTeam: away.team.name,
      awayTeamId: away.team.id,
      homeTeam: home.team.name,
      homeTeamId: home.team.id,
      awayPitcher: { name: awayPitcher.fullName, mlbId: awayPitcher.id },
      homePitcher: { name: homePitcher.fullName, mlbId: homePitcher.id },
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
    .filter(p => p.position?.type !== 'Pitcher')
    .map(p => ({
      name: p.person.fullName,
      mlbId: p.person.id,
    }));
}

function getTodayString() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}