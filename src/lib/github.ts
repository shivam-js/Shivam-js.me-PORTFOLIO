const GITHUB_USERNAME = "shivam-js";
const FALLBACK_PUBLIC_REPOS = 20;

export interface GitHubStats {
  publicRepos: number;
  followers?: number;
  source: "live" | "fallback";
}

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
