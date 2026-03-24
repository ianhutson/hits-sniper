import puppeteer from 'puppeteer';
import { format } from 'date-fns';

// ─── Browser helpers ────────────────────────────────────────────────────────

async function launchBrowser() {
  return puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  });
}

async function getPage(browser) {
  const page = await browser.newPage();
  await page.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );
  // Respect robots / be a good citizen — add a small delay between requests
  page.setDefaultNavigationTimeout(30_000);
  return page;
}

// ─── Step 1: Get today's probable pitchers from Baseball Reference ───────────

export async function getTodaysMatchups() {
  const browser = await launchBrowser();
  const page = await getPage(browser);

  try {
    const today = format(new Date(), 'yyyyMMdd');
    const url = `https://www.baseball-reference.com/previews/index.shtml`;
    console.log(`   Navigating to: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await delay(1500);

    const matchups = await page.evaluate(() => {
      const games = [];
      // BBRef preview page lists games in divs with class "game_summary"
      const gameDivs = document.querySelectorAll('.game_summary');

      gameDivs.forEach(div => {
        try {
          // Team names
          const teamLinks = div.querySelectorAll('.teams td.winner a, .teams td a');
          const teamNames = Array.from(teamLinks).map(a => a.textContent.trim());
          if (teamNames.length < 2) return;

          const [awayTeam, homeTeam] = teamNames;

          // Probable pitchers — BBRef lists them in a "linescore" or "pitcher" section
          const pitcherLinks = div.querySelectorAll('.pitcher a');
          const pitcherNames = Array.from(pitcherLinks).map(a => ({
            name: a.textContent.trim(),
            href: a.getAttribute('href'), // e.g. /players/s/scherma01.shtml
          }));

          if (pitcherNames.length < 2) return; // Skip games without announced starters

          games.push({
            awayTeam,
            homeTeam,
            awayPitcher: pitcherNames[0],
            homePitcher: pitcherNames[1],
          });
        } catch {
          // Skip malformed entries
        }
      });

      return games;
    });

    console.log(`   Parsed ${matchups.length} games with announced starters`);
    await browser.close();
    return matchups;
  } catch (err) {
    await browser.close();
    throw new Error(`Failed to fetch today's matchups: ${err.message}`);
  }
}

// ─── Step 2: For a given batter, get their career splits vs a specific pitcher ─

/**
 * Scrapes Baseball Reference for a batter's career stats vs a specific pitcher.
 * URL pattern: /frpitchers/[pitcherID]_vs_[batterID].shtml
 *
 * Returns: { pa, ops } or null if not found / insufficient data
 */
export async function getBatterVsPitcherSplits(batterHref, pitcherHref) {
  const browser = await launchBrowser();
  const page = await getPage(browser);

  try {
    // Extract player IDs from hrefs like /players/s/scherma01.shtml
    const pitcherId = extractPlayerId(pitcherHref);
    const batterId = extractPlayerId(batterHref);

    if (!pitcherId || !batterId) return null;

    const url = `https://www.baseball-reference.com/frpitchers/${pitcherId}_vs_${batterId}.shtml`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await delay(1000);

    const splits = await page.evaluate(() => {
      // The career totals row in the pitcher-vs-batter table
      const rows = document.querySelectorAll('#pitcher_vs_batter tr');
      for (const row of rows) {
        const th = row.querySelector('th');
        if (th && th.textContent.trim().toLowerCase() === 'career') {
          const cells = row.querySelectorAll('td');
          // Column order: PA, AB, H, 2B, 3B, HR, RBI, BB, SO, BA, OBP, SLG, OPS
          const pa = parseInt(cells[0]?.textContent.trim(), 10);
          const ops = parseFloat(cells[12]?.textContent.trim());
          return { pa: isNaN(pa) ? 0 : pa, ops: isNaN(ops) ? 0 : ops };
        }
      }
      return null;
    });

    await browser.close();
    return splits;
  } catch (err) {
    await browser.close();
    console.warn(`   ⚠️  Could not fetch splits for ${batterHref} vs ${pitcherHref}: ${err.message}`);
    return null;
  }
}

// ─── Step 3: Get the roster / lineup for a team to know who faces which pitcher ─

/**
 * Fetches the active roster batters for a team from BBRef's team page.
 * Returns an array of { name, href } objects for position players.
 */
export async function getTeamBatters(teamAbbrev) {
  const browser = await launchBrowser();
  const page = await getPage(browser);

  try {
    // BBRef uses uppercase 3-letter abbreviations
    const url = `https://www.baseball-reference.com/teams/${teamAbbrev.toUpperCase()}/2025-roster.shtml`;
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await delay(1000);

    const batters = await page.evaluate(() => {
      const players = [];
      // The 40-man roster table has id "the40man"
      const rows = document.querySelectorAll('#the40man tbody tr');
      rows.forEach(row => {
        const pos = row.querySelector('td[data-stat="pos"]')?.textContent.trim();
        // Skip pitchers (P) and empty rows
        if (!pos || pos === 'P' || pos === 'RP' || pos === 'SP') return;

        const nameCell = row.querySelector('td[data-stat="name_display"] a');
        if (!nameCell) return;

        players.push({
          name: nameCell.textContent.trim(),
          href: nameCell.getAttribute('href'),
        });
      });
      return players;
    });

    await browser.close();
    return batters;
  } catch (err) {
    await browser.close();
    console.warn(`   ⚠️  Could not fetch roster for ${teamAbbrev}: ${err.message}`);
    return [];
  }
}

// ─── Utilities ───────────────────────────────────────────────────────────────

function extractPlayerId(href) {
  // /players/s/scherma01.shtml → scherma01
  if (!href) return null;
  const match = href.match(/\/players\/[a-z]\/([a-z0-9]+)\.shtml/i);
  return match ? match[1] : null;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ─── BBRef team abbreviation map ──────────────────────────────────────────────
// Maps common team names to BBRef's 3-letter abbreviation

export const TEAM_ABBREV_MAP = {
  'Arizona Diamondbacks': 'ARI', 'Atlanta Braves': 'ATL', 'Baltimore Orioles': 'BAL',
  'Boston Red Sox': 'BOS', 'Chicago Cubs': 'CHC', 'Chicago White Sox': 'CHA',
  'Cincinnati Reds': 'CIN', 'Cleveland Guardians': 'CLE', 'Colorado Rockies': 'COL',
  'Detroit Tigers': 'DET', 'Houston Astros': 'HOU', 'Kansas City Royals': 'KCR',
  'Los Angeles Angels': 'LAA', 'Los Angeles Dodgers': 'LAD', 'Miami Marlins': 'MIA',
  'Milwaukee Brewers': 'MIL', 'Minnesota Twins': 'MIN', 'New York Mets': 'NYM',
  'New York Yankees': 'NYY', 'Oakland Athletics': 'OAK', 'Philadelphia Phillies': 'PHI',
  'Pittsburgh Pirates': 'PIT', 'San Diego Padres': 'SDP', 'San Francisco Giants': 'SFG',
  'Seattle Mariners': 'SEA', 'St. Louis Cardinals': 'STL', 'Tampa Bay Rays': 'TBR',
  'Texas Rangers': 'TEX', 'Toronto Blue Jays': 'TOR', 'Washington Nationals': 'WSN',
  // Short forms BBRef sometimes uses
  'Diamondbacks': 'ARI', 'Braves': 'ATL', 'Orioles': 'BAL', 'Red Sox': 'BOS',
  'Cubs': 'CHC', 'White Sox': 'CHA', 'Reds': 'CIN', 'Guardians': 'CLE',
  'Rockies': 'COL', 'Tigers': 'DET', 'Astros': 'HOU', 'Royals': 'KCR',
  'Angels': 'LAA', 'Dodgers': 'LAD', 'Marlins': 'MIA', 'Brewers': 'MIL',
  'Twins': 'MIN', 'Mets': 'NYM', 'Yankees': 'NYY', 'Athletics': 'OAK',
  'Phillies': 'PHI', 'Pirates': 'PIT', 'Padres': 'SDP', 'Giants': 'SFG',
  'Mariners': 'SEA', 'Cardinals': 'STL', 'Rays': 'TBR', 'Rangers': 'TEX',
  'Blue Jays': 'TOR', 'Nationals': 'WSN',
};