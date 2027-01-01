const GITHUB_USERNAME = "shivam-js";
const FALLBACK_PUBLIC_REPOS = 20;

export interface GitHubStats {
  publicRepos: number;
  followers?: number;
  source: "live" | "fallback";
}

export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  tooltip: string;
}

export interface GitHubContributionsData {
  username: string;
  year: number;
  heading: string;
  total: number;
  activeDays: number;
  longestStreak: number;
  currentStreak: number;
  weeks: (ContributionDay | null)[][];
  monthLabels: { label: string; col: number }[];
  source: "live" | "fallback";
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/**
 * Fetches live public repository count from the GitHub REST API with ISR caching.
 * Revalidates automatically every 3 minutes on Vercel without needing a redeploy.
 * Optionally uses GITHUB_TOKEN if configured in environment variables (higher rate limit).
 */
export async function getGitHubStats(): Promise<GitHubStats> {
  try {
    const headers: HeadersInit = {
      Accept: "application/vnd.github+json",
      "User-Agent": "shivam-js-portfolio",
    };

    const token = process.env.GITHUB_TOKEN;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`https://api.github.com/users/${GITHUB_USERNAME}`, {
      headers,
      next: { revalidate: 180 },
    });

    if (!res.ok) {
      return { publicRepos: FALLBACK_PUBLIC_REPOS, source: "fallback" };
    }

    const data: unknown = await res.json();
    if (
      typeof data === "object" &&
      data !== null &&
      "public_repos" in data &&
      typeof (data as { public_repos: unknown }).public_repos === "number"
    ) {
      return {
        publicRepos: (data as { public_repos: number }).public_repos,
        followers:
          "followers" in data &&
          typeof (data as { followers: unknown }).followers === "number"
            ? (data as { followers: number }).followers
            : undefined,
        source: "live",
      };
    }

    return { publicRepos: FALLBACK_PUBLIC_REPOS, source: "fallback" };
  } catch {
    return { publicRepos: FALLBACK_PUBLIC_REPOS, source: "fallback" };
  }
}

function parseTooltipCount(tooltip: string): number {
  if (!tooltip || /^no\s+contributions/i.test(tooltip)) return 0;
  const match = tooltip.match(/([\d,]+)\s+contribution/i);
  return match ? Number.parseInt(match[1].replace(/,/g, ""), 10) : 0;
}

/**
 * Fetches the exact calendar-year public contribution graph directly from GitHub
 * (e.g. ?from=2027-01-01&to=2027-12-31).
 * Zero API keys required, 100% faithful to github.com/shivam-js, cached via 3-minute ISR.
 */
export async function getGitHubContributionsForYear(
  year: number
): Promise<GitHubContributionsData> {
  const empty: GitHubContributionsData = {
    username: GITHUB_USERNAME,
    year,
    heading: `Contributions in ${year}`,
    total: 0,
    activeDays: 0,
    longestStreak: 0,
    currentStreak: 0,
    weeks: [],
    monthLabels: [],
    source: "fallback",
  };

  try {
    const res = await fetch(
      `https://github.com/users/${GITHUB_USERNAME}/contributions?from=${year}-01-01&to=${year}-12-31`,
      {
        headers: {
          "User-Agent": "shivam-js-portfolio",
          Accept: "text/html",
        },
        next: { revalidate: 180 },
      }
    );

    if (!res.ok) return empty;
    const html = await res.text();

    // Extract heading e.g. "2 contributions in 2027"
    const h2Match = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const heading = h2Match
      ? h2Match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()
      : `Contributions in ${year}`;

    // Build tooltip lookup map: elementId -> tooltip text
    const tooltipMap = new Map<string, string>();
    const tooltipRegex =
      /for="(contribution-day-component-\d+-\d+)"[^>]*>([^<]+)<\/tool-tip>/g;
    let tipMatch: RegExpExecArray | null;
    while ((tipMatch = tooltipRegex.exec(html)) !== null) {
      tooltipMap.set(tipMatch[1], tipMatch[2].trim());
    }

    // Parse every <td> contribution cell regardless of attribute order
    const tdRegex = /<td\b[^>]*class="[^"]*ContributionCalendar-day[^"]*"[^>]*>/g;
    const cells: {
      row: number;
      col: number;
      day: ContributionDay;
    }[] = [];

    let maxCol = 0;
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(html)) !== null) {
      const tag = tdMatch[0];
      const date = tag.match(/data-date="([^"]+)"/)?.[1];
      const id = tag.match(/id="(contribution-day-component-(\d+)-(\d+))"/)?.[1];
      const rc = tag.match(/id="contribution-day-component-(\d+)-(\d+)"/);
      const rawLevel = tag.match(/data-level="([0-4])"/)?.[1];

      if (!date || !id || !rc || !rawLevel) continue;

      const row = Number.parseInt(rc[1], 10);
      const col = Number.parseInt(rc[2], 10);
      const level = Number.parseInt(rawLevel, 10) as 0 | 1 | 2 | 3 | 4;
      if (col > maxCol) maxCol = col;

      const tooltip = tooltipMap.get(id) ?? `${date}`;
      const count = parseTooltipCount(tooltip);

      cells.push({
        row,
        col,
        day: { date, count, level, tooltip },
      });
    }

    if (cells.length === 0) return empty;

    // Organize into weeks[col][row]
    const weeks: (ContributionDay | null)[][] = Array.from(
      { length: maxCol + 1 },
      () => Array<ContributionDay | null>(7).fill(null)
    );

    for (const c of cells) {
      if (weeks[c.col] && c.row >= 0 && c.row < 7) {
        weeks[c.col][c.row] = c.day;
      }
    }

    // Sort chronologically for exact stats & streaks
    const ordered = [...cells]
      .map((c) => c.day)
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalFromHeading = heading.match(/([\d,]+)\s+contribution/i);
    const totalFromDays = ordered.reduce((sum, d) => sum + d.count, 0);
    const total = totalFromHeading
      ? Number.parseInt(totalFromHeading[1].replace(/,/g, ""), 10)
      : totalFromDays;

    const activeDays = ordered.filter((d) => d.count > 0 || d.level > 0).length;

    let longestStreak = 0;
    let running = 0;
    for (const d of ordered) {
      if (d.count > 0 || d.level > 0) {
        running += 1;
        if (running > longestStreak) longestStreak = running;
      } else {
        running = 0;
      }
    }

    // Current streak: walk backward from the latest day that has occurred (<= today)
    const todayStr = new Date().toISOString().slice(0, 10);
    const pastDays = ordered.filter((d) => d.date <= todayStr);
    let currentStreak = 0;
    let idx = pastDays.length - 1;
    if (idx >= 0 && pastDays[idx].count === 0 && pastDays[idx].level === 0) {
      idx -= 1;
    }
    while (idx >= 0 && (pastDays[idx].count > 0 || pastDays[idx].level > 0)) {
      currentStreak += 1;
      idx -= 1;
    }

    // Month labels positioned at the first column where a new month appears
    const monthLabels: { label: string; col: number }[] = [];
    let lastMonth = -1;
    for (let col = 0; col < weeks.length; col++) {
      const firstDay = weeks[col].find((d) => d !== null);
      if (!firstDay) continue;
      const month = Number.parseInt(firstDay.date.slice(5, 7), 10) - 1;
      if (month !== lastMonth) {
        if (col === 0 && weeks.length > 1) {
          const secondColDay = weeks[1]?.find((d) => d !== null);
          const secondMonth = secondColDay
            ? Number.parseInt(secondColDay.date.slice(5, 7), 10) - 1
            : month;
          if (secondMonth !== month) {
            lastMonth = month;
            continue;
          }
        }
        monthLabels.push({ label: MONTH_NAMES[month], col });
        lastMonth = month;
      }
    }

    return {
      username: GITHUB_USERNAME,
      year,
      heading,
      total,
      activeDays,
      longestStreak,
      currentStreak,
      weeks,
      monthLabels,
      source: "live",
    };
  } catch {
    return empty;
  }
}

/**
 * Fetches the current calendar year + previous year in parallel.
 * Automatically rolls over when the calendar year changes.
 */
export async function getGitHubContributions(): Promise<GitHubContributionsData[]> {
  const currentYear = new Date().getFullYear();
  const [curr, prev] = await Promise.all([
    getGitHubContributionsForYear(currentYear),
    getGitHubContributionsForYear(currentYear - 1),
  ]);

  const list: GitHubContributionsData[] = [];
  if (curr.weeks.length > 0) list.push(curr);
  if (prev.weeks.length > 0 && prev.total > 0) list.push(prev);
  return list;
}
