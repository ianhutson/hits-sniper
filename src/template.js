/**
 * Builds an HTML email body for the daily baseball matchup report.
 */
export function buildEmailHtml(qualifiers, dateStr) {
  const hasResults = qualifiers.length > 0;

  const tableRows = qualifiers
    .map(({ batter, pitcher, game, splits }) => {
      const opsFormatted = splits.ops.toFixed(3);
      const opsColor =
        splits.ops >= 1.1
          ? "#16a34a"
          : splits.ops >= 1.0
            ? "#2563eb"
            : "#374151";

      return `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px 16px;">
          <div style="font-weight: 600; color: #111827;">${escHtml(batter.name)}</div>
          <div style="font-size: 12px; color: #6b7280;">${escHtml(batter.team)}</div>
        </td>
        <td style="padding: 12px 16px;">
          <div style="font-weight: 600; color: #111827;">${escHtml(pitcher.name)}</div>
          <div style="font-size: 12px; color: #6b7280;">${escHtml(pitcher.team)}</div>
        </td>
        <td style="padding: 12px 16px; text-align: center; font-size: 12px; color: #6b7280;">
          ${escHtml(game.awayTeam)} @ ${escHtml(game.homeTeam)}
        </td>
        <td style="padding: 12px 16px; text-align: center; font-weight: 700; color: #374151;">
          ${splits.pa}
        </td>
        <td style="padding: 12px 16px; text-align: center; font-weight: 700; color: ${opsColor}; font-size: 16px;">
          ${opsFormatted}
        </td>
      </tr>`;
    })
    .join("");

  const noResultsMessage = `
    <tr>
      <td colspan="5" style="padding: 32px; text-align: center; color: #6b7280;">
        No batters met the criteria today (≥${process.env.MIN_PA || 10} PA &amp; ≥${process.env.MIN_OPS || ".950"} OPS vs today's starter).
      </td>
    </tr>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>⚾ Baseball Matchup Report — ${escHtml(dateStr)}</title>
</head>
<body style="margin: 0; padding: 0; background: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="background: #f3f4f6; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width: 700px; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">

          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #1e3a5f 0%, #1a56db 100%); padding: 28px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="font-size: 28px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">
                      ⚾ Daily Matchup Report
                    </div>
                    <div style="font-size: 15px; color: #93c5fd; margin-top: 4px;">${escHtml(dateStr)}</div>
                  </td>
                  <td align="right" style="vertical-align: top;">
                    <div style="background: rgba(255,255,255,0.15); border-radius: 8px; padding: 10px 16px; text-align: center;">
                      <div style="font-size: 28px; font-weight: 800; color: #ffffff;">${qualifiers.length}</div>
                      <div style="font-size: 11px; color: #bfdbfe; text-transform: uppercase; letter-spacing: 0.5px;">Qualifier${qualifiers.length !== 1 ? "s" : ""}</div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Criteria banner -->
          <tr>
            <td style="background: #eff6ff; border-bottom: 1px solid #dbeafe; padding: 12px 32px;">
              <span style="font-size: 13px; color: #1d4ed8;">
                <strong>Criteria:</strong> ≥${process.env.MIN_PA || 10} career plate appearances vs today's starting pitcher
                &nbsp;+&nbsp; ≥${process.env.MIN_OPS || ".950"} OPS in those matchups
              </span>
            </td>
          </tr>

          <!-- Table -->
          <tr>
            <td style="padding: 0;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <!-- Column headers -->
                <tr style="background: #f9fafb; border-bottom: 2px solid #e5e7eb;">
                  <th style="padding: 12px 16px; text-align: left; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Batter</th>
                  <th style="padding: 12px 16px; text-align: left; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Pitcher</th>
                  <th style="padding: 12px 16px; text-align: center; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">Game</th>
                  <th style="padding: 12px 16px; text-align: center; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">PA</th>
                  <th style="padding: 12px 16px; text-align: center; font-size: 11px; font-weight: 600; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px;">OPS</th>
                </tr>
                ${hasResults ? tableRows : noResultsMessage}
              </table>
            </td>
          </tr>

          <!-- OPS Legend -->
          ${
            hasResults
              ? `
          <tr>
            <td style="padding: 16px 32px; border-top: 1px solid #e5e7eb; background: #f9fafb;">
              <span style="font-size: 12px; color: #6b7280;">
                OPS color scale:&nbsp;
                <span style="color: #16a34a; font-weight: 600;">■ ≥1.100</span>&nbsp;&nbsp;
                <span style="color: #2563eb; font-weight: 600;">■ ≥1.000</span>&nbsp;&nbsp;
                <span style="color: #374151; font-weight: 600;">■ ≥0.950</span>
              </span>
            </td>
          </tr>`
              : ""
          }

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; border-top: 1px solid #e5e7eb; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Data sourced from Baseball Reference &bull; Generated automatically
              </p>
              <p style="margin: 6px 0 0; font-size: 11px; color: #d1d5db;">
                To unsubscribe, contact the sender.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>`;
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
