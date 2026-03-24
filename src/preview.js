/**
 * Preview script — generates a sample HTML email and saves it to preview.html
 * so you can open it in a browser before running the full scraper.
 *
 * Usage: npm run preview-email
 */
import { writeFileSync } from "fs";
import { buildEmailHtml } from "./template.js";
import { format } from "date-fns";

const today = format(new Date(), "MMMM d, yyyy");

// Sample data to preview the email layout
const sampleQualifiers = [
  {
    batter: { name: "Freddie Freeman", team: "Los Angeles Dodgers" },
    pitcher: { name: "Max Scherzer", team: "New York Mets" },
    game: { awayTeam: "New York Mets", homeTeam: "Los Angeles Dodgers" },
    splits: { pa: 34, ops: 1.182 },
  },
  {
    batter: { name: "Paul Goldschmidt", team: "St. Louis Cardinals" },
    pitcher: { name: "Sandy Alcantara", team: "Miami Marlins" },
    game: { awayTeam: "St. Louis Cardinals", homeTeam: "Miami Marlins" },
    splits: { pa: 22, ops: 1.045 },
  },
  {
    batter: { name: "Trea Turner", team: "Philadelphia Phillies" },
    pitcher: { name: "Pablo López", team: "Minnesota Twins" },
    game: { awayTeam: "Minnesota Twins", homeTeam: "Philadelphia Phillies" },
    splits: { pa: 15, ops: 0.983 },
  },
];

const html = buildEmailHtml(sampleQualifiers, today);
writeFileSync("preview.html", html, "utf8");
console.log(
  "✅ Email preview written to preview.html — open it in your browser!",
);
