# ⚾ Baseball Matchup Report

Automatically scrapes today's MLB slate, finds every batter with **≥10 career plate appearances** against their opposing starter **and a ≥.950 OPS** in those matchups, and emails a formatted report to your subscriber list.

---

## How It Works

```
Baseball Reference (today's games + probable pitchers)
    ↓
For each game: fetch both teams' position player rosters
    ↓
For each batter: scrape career splits vs today's opposing starter
    ↓
Filter: PA ≥ 10 AND OPS ≥ .950
    ↓
Build HTML email → send via SMTP
```

---

## Setup

### 1. Install

```bash
npm install
```

### 2. Configure

```bash
cp .env.example .env
# Edit .env with your SMTP credentials and recipient list
```

### 3. Gmail App Password (recommended)

If using Gmail, you'll need an **App Password** (not your regular password):

1. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
2. Create a new app password for "Mail"
3. Use that 16-character password as `SMTP_PASS`

### 4. Run

```bash
npm start
```

### Preview the email without scraping

```bash
npm run preview-email
# Opens preview.html with sample data
```

---

## Scheduling (run every morning)

### macOS / Linux — cron

```bash
crontab -e

# Run at 9:00 AM every day
0 9 * * * cd /path/to/baseball-report && npm start >> logs/report.log 2>&1
```

### GitHub Actions (free, cloud-based)

Create `.github/workflows/daily-report.yml`:

```yaml
name: Daily Baseball Report
on:
  schedule:
    - cron: "0 13 * * *" # 9 AM ET (UTC-4)

jobs:
  report:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm ci
      - run: npm start
        env:
          RECIPIENT_EMAILS: ${{ secrets.RECIPIENT_EMAILS }}
          SMTP_HOST: ${{ secrets.SMTP_HOST }}
          SMTP_PORT: ${{ secrets.SMTP_PORT }}
          SMTP_USER: ${{ secrets.SMTP_USER }}
          SMTP_PASS: ${{ secrets.SMTP_PASS }}
```

Add all the env vars as GitHub Secrets in your repo settings.

---

## Configuration

| Variable           | Default   | Description                         |
| ------------------ | --------- | ----------------------------------- |
| `RECIPIENT_EMAILS` | —         | Comma-separated email list          |
| `SMTP_HOST`        | —         | e.g. `smtp.gmail.com`               |
| `SMTP_PORT`        | `587`     | Usually 587 (TLS) or 465 (SSL)      |
| `SMTP_SECURE`      | `false`   | Set `true` for port 465             |
| `SMTP_USER`        | —         | Your email / API key                |
| `SMTP_PASS`        | —         | Your password / App Password        |
| `EMAIL_FROM`       | SMTP_USER | Sender display name + address       |
| `MIN_PA`           | `10`      | Minimum plate appearances threshold |
| `MIN_OPS`          | `0.950`   | Minimum OPS threshold               |

---

## Notes on Scraping

- Data comes from **Baseball Reference** (free, no API key required)
- The scraper adds small delays between requests to be respectful of BBRef's servers
- BBRef does not have a public API — if you want more stability, consider [Stathead](https://stathead.com) (paid) or the [MLB Stats API](https://statsapi.mlb.com) (free, official)
- If BBRef changes its HTML structure, the selectors in `scraper.js` may need updating

---

## File Structure

```
baseball-report/
├── src/
│   ├── index.js      # Entry point / orchestrator
│   ├── scraper.js    # Puppeteer scraping logic
│   ├── filter.js     # PA + OPS filtering
│   ├── template.js   # HTML email builder
│   ├── mailer.js     # Nodemailer sender
│   └── preview.js    # Local email preview
├── .env.example      # Config template
└── README.md
```
