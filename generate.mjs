// Renders github-stats.svg with github-readme-stats' fetcher, counting private commits.
import { writeFileSync } from "node:fs";
import { fetchStats } from "github-readme-stats/src/fetchers/stats.js";
import { calculateRank } from "github-readme-stats/src/calculateRank.js";

const USERNAME = "barbatus";
const TOKEN = process.env.PAT_1; // github-readme-stats reads PAT_<n>
if (!TOKEN) {
  console.error("Missing PAT_1 env var (a GitHub token with repo scope).");
  process.exit(1);
}

const stats = await fetchStats(USERNAME, false, [], false, false, false, undefined);

// fetchStats counts public commits only; most of the work is in private repos.
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    query: `{ user(login:"${USERNAME}") {
      contributionsCollection { restrictedContributionsCount }
      followers { totalCount }
    } }`,
  }),
});
const { data, errors } = await res.json();
if (errors) throw new Error(JSON.stringify(errors));
stats.totalCommits += data.user.contributionsCollection.restrictedContributionsCount;
stats.rank = calculateRank({
  all_commits: false,
  commits: stats.totalCommits,
  prs: stats.totalPRs,
  issues: stats.totalIssues,
  reviews: stats.totalReviews,
  repos: 0,
  stars: stats.totalStars,
  followers: data.user.followers.totalCount,
});

const fmt = (n) => n.toLocaleString("en-US");
const top = Math.max(1, Math.round(stats.rank.percentile));
const metrics = [
  [fmt(stats.totalStars), "Stars", "Own repos"],
  [fmt(stats.totalCommits), "Commits", "Last 12 months"],
  [fmt(stats.totalPRs), "Pull requests", "All time"],
  [fmt(stats.totalIssues), "Issues", "All time"],
  [fmt(stats.contributedTo), "Repositories", "Contributed to"],
  [stats.rank.level, "Rank", `Top ${top}%`],
];
const cells = metrics
  .map(([value, label, detail], i) => {
    const x = 24 + (i % 3) * 208;
    const y = 25 + Math.floor(i / 3) * 116;
    return `<g transform="translate(${x} ${y})"><text class="label">${label}</text><text class="value" y="40">${value}</text><text class="detail" y="66">${detail}</text></g>`;
  })
  .join("\n    ");

writeFileSync(
  "github-stats.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="624" height="233" viewBox="0 0 624 233" role="img" aria-labelledby="t">
  <title id="t">GitHub stats: ${metrics.map(([v, l]) => `${l} ${v}`).join(", ")}</title>
  <style>
    svg { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .panel { fill: #f6f8fa; } .line { fill: none; stroke: #d0d7de; }
    .label { fill: #0969da; font-size: 17px; font-weight: 600; }
    .value { fill: #1f2328; font-size: 33px; font-weight: 700; }
    .detail { fill: #59636e; font-size: 15px; }
    @media (prefers-color-scheme: dark) {
      .panel { fill: #161b22; } .line { stroke: #30363d; }
      .label { fill: #58a6ff; } .value { fill: #f0f6fc; } .detail { fill: #9198a1; }
    }
  </style>
  <rect class="panel" x=".5" y=".5" width="623" height="232" rx="14"/>
  <path class="line" d="M208 1v231M416 1v231M1 116.5h622"/>
  <rect class="line" x=".5" y=".5" width="623" height="232" rx="14"/>
  <g transform="translate(0 10)">
    ${cells}
  </g>
</svg>
`,
);
console.log(metrics.map(([v, l]) => `${l}=${v}`).join(" "));
