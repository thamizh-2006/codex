import { Router, Request, Response } from 'express';
import https from 'https';

const router = Router();

interface ContestItem {
  id: string;
  platform: string;
  name: string;
  type: string;
  startTime: string;
  endTime?: string;
  duration: string;
  url: string;
}

function formatDurationSeconds(sec: number): string {
  if (!sec || isNaN(sec)) return '2h 0m';
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function formatDurationMinutes(min: number): string {
  if (!min || isNaN(min)) return '2h 0m';
  return formatDurationSeconds(min * 60);
}

/** Fetch raw HTML with redirect support */
function fetchHTML(urlStr: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const doFetch = (url: string, depth: number) => {
      if (depth > 5) return reject(new Error('Too many redirects'));
      const mod = url.startsWith('http://') ? require('http') : https;
      mod.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        timeout: 8000,
      }, (res: any) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          const next = res.headers.location.startsWith('http')
            ? res.headers.location
            : new URL(res.headers.location, url).href;
          res.resume();
          return doFetch(next, depth + 1);
        }
        let body = '';
        res.on('data', (c: any) => body += c);
        res.on('end', () => resolve(body));
        res.on('error', reject);
      }).on('error', reject).on('timeout', () => reject(new Error('Timeout')));
    };
    doFetch(urlStr, 0);
  });
}

// ── 1. LeetCode Official GraphQL ─────────────────────────────────────
async function fetchLeetCodeContests(): Promise<ContestItem[]> {
  try {
    const res = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Referer': 'https://leetcode.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
      },
      body: JSON.stringify({
        query: '{ allContests { title startTime duration titleSlug } }',
      }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json() as any;
    const now = Date.now() / 1000;
    const upcoming = (data.data?.allContests || []).filter((c: any) => c.startTime > now);
    return upcoming.map((c: any) => ({
      id: `lc-${c.titleSlug}`,
      platform: 'leetcode',
      name: c.title,
      type: 'Official Contest',
      startTime: new Date(c.startTime * 1000).toISOString(),
      duration: formatDurationSeconds(c.duration),
      url: `https://leetcode.com/contest/${c.titleSlug}/`,
    }));
  } catch (e) {
    console.warn('[contests] LeetCode fetch error:', e);
    return [];
  }
}

// ── 2. CodeChef Official REST API ─────────────────────────────────────
async function fetchCodeChefContests(): Promise<ContestItem[]> {
  try {
    const res = await fetch(
      'https://www.codechef.com/api/list/contests/all?sort_by=START&sorting_order=asc&offset=0&mode=premium',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      }
    );
    const data = await res.json() as any;
    const future: any[] = data.future_contests || [];
    const present: any[] = data.present_contests || [];
    return [...present, ...future].map((c: any, idx: number) => {
      const durationMins = parseInt(c.contest_duration) || 120;
      return {
        id: `cc-${c.contest_code || idx}`,
        platform: 'codechef',
        name: c.contest_name,
        type: 'Rated Contest',
        startTime: c.contest_start_date_iso || c.contest_start_date,
        endTime: c.contest_end_date_iso,
        duration: formatDurationMinutes(durationMins),
        url: `https://www.codechef.com/${c.contest_code}`,
      };
    });
  } catch (e) {
    console.warn('[contests] CodeChef fetch error:', e);
    return [];
  }
}

// ── 3. Codeforces Official REST API ──────────────────────────────────
async function fetchCodeforcesContests(): Promise<ContestItem[]> {
  try {
    const res = await fetch('https://codeforces.com/api/contest.list?gym=false', {
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json() as any;
    if (data?.status !== 'OK' || !Array.isArray(data.result)) return [];
    return data.result
      .filter((c: any) => c.phase === 'BEFORE')
      .map((c: any) => ({
        id: `cf-${c.id}`,
        platform: 'codeforces',
        name: c.name,
        type: c.type === 'CF' ? 'Rated Round' : c.type || 'Rated Round',
        startTime: new Date(c.startTimeSeconds * 1000).toISOString(),
        duration: formatDurationSeconds(c.durationSeconds),
        url: `https://codeforces.com/contests/${c.id}`,
      }));
  } catch (e) {
    console.warn('[contests] Codeforces fetch error:', e);
    return [];
  }
}

// ── 4. AtCoder HTML Scraper ───────────────────────────────────────────
async function fetchAtCoderContests(): Promise<ContestItem[]> {
  try {
    const html = await fetchHTML('https://atcoder.jp/contests/?lang=en');
    const now = Date.now();
    const results: ContestItem[] = [];

    // Find "Upcoming Contests" section
    const upcomingIdx = html.indexOf('Upcoming Contests');
    if (upcomingIdx === -1) return [];

    const endMarker = html.indexOf('Active Contests', upcomingIdx);
    const section = html.slice(upcomingIdx, endMarker === -1 ? upcomingIdx + 12000 : endMarker);

    // Each row format in text: "2026-08-22 21:00:00+0900 Ⓐ◉ Contest Name 01:40 1200-2799"
    // Grab table rows
    const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
    let trMatch: RegExpExecArray | null;

    while ((trMatch = trRe.exec(section)) !== null) {
      const rowHtml = trMatch[1];
      // Extract ISO-ish date: like 2026-08-22 21:00:00+0900
      const dateMatch = rowHtml.match(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\+\d{4})/);
      if (!dateMatch) continue;

      const startTime = new Date(dateMatch[1]).toISOString();
      if (new Date(startTime).getTime() < now) continue;  // skip past contests

      // Extract contest name and slug
      const hrefMatch = rowHtml.match(/href="\/contests\/([a-z0-9_]+)"[^>]*>([^<]+)<\/a>/);
      if (!hrefMatch) continue;

      const slug = hrefMatch[1];
      const name = hrefMatch[2].trim();
      if (!name || name.length < 3) continue;

      // Duration: look for the duration pattern after stripping the date prefix
      // Row text looks like: "2026-08-22 21:00:00+0900 ... Contest Name 01:40 - 1999"
      // We need to strip the datetime portion so we don't match "21:00" as duration
      const rowText = rowHtml.replace(/<[^>]+>/g, ' ');
      // Remove the date prefix (YYYY-MM-DD HH:MM:SS+ZZZZ) from the text
      const textWithoutDate = rowText.replace(/\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\+\d{4}/, '');
      // Now find the first HH:MM pattern — this is the duration
      const durMatch = textWithoutDate.match(/\b(\d{1,3}):(\d{2})\b/);
      let duration = '1h 40m';
      if (durMatch) {
        const hrs = parseInt(durMatch[1]);
        const mins = parseInt(durMatch[2]);
        // Sanity check: AtCoder contests are max 240h (AHC), typical ABC is 1h40m
        if (hrs <= 240) {
          duration = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
        }
      }

      // Determine type from slug
      let type = 'Rated Contest';
      if (slug.startsWith('abc')) type = 'Beginner Contest';
      else if (slug.startsWith('arc')) type = 'Regular Contest';
      else if (slug.startsWith('agc')) type = 'Grand Contest';
      else if (slug.startsWith('ahc')) type = 'Heuristic Contest';

      results.push({
        id: `ac-${slug}`,
        platform: 'atcoder',
        name,
        type,
        startTime,
        duration,
        url: `https://atcoder.jp/contests/${slug}`,
      });
    }

    return results;
  } catch (e) {
    console.warn('[contests] AtCoder fetch error:', e);
    return [];
  }
}

// ── 5. HackerEarth Official API ───────────────────────────────────────
async function fetchHackerEarthContests(): Promise<ContestItem[]> {
  try {
    const res = await fetch('https://www.hackerearth.com/api/hackerearth/challenge/?challenge_type=&format=json&status=upcoming&limit=20', {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json() as any;
    const challenges: any[] = data.results?.challenge || data.objects || data || [];
    if (!Array.isArray(challenges)) return [];

    return challenges.slice(0, 10).map((c: any, idx: number) => ({
      id: `he-${c.id || idx}`,
      platform: 'hackerearth',
      name: c.title || c.name || 'HackerEarth Challenge',
      type: c.type || 'Programming Challenge',
      startTime: c.start_utc || c.startUtc || new Date().toISOString(),
      duration: c.end_utc ? `${Math.round((new Date(c.end_utc).getTime() - new Date(c.start_utc || '').getTime()) / 3600000)}h` : '3h',
      url: c.url || 'https://www.hackerearth.com/challenges/',
    }));
  } catch (e) {
    console.warn('[contests] HackerEarth fetch error:', e);
    return [];
  }
}

// ── 6. GeeksforGeeks Contest API ──────────────────────────────────────
async function fetchGFGContests(): Promise<ContestItem[]> {
  try {
    const res = await fetch('https://practiceapi.geeksforgeeks.org/api/v1/events/?type=contest&sub_type=upcoming', {
      headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = await res.json() as any;
    const items: any[] = data.results?.upcoming || data.results || [];
    if (!Array.isArray(items)) return [];

    return items.slice(0, 10).map((c: any, idx: number) => ({
      id: `gfg-${c.slug || idx}`,
      platform: 'gfg',
      name: c.name || 'GFG Contest',
      type: 'Weekly Contest',
      startTime: c.start_time || new Date().toISOString(),
      duration: c.duration || '2h 0m',
      url: c.url || `https://practice.geeksforgeeks.org/events/`,
    }));
  } catch (e) {
    console.warn('[contests] GFG fetch error:', e);
    return [];
  }
}

// ── Main Contest Aggregation Route ────────────────────────────────────
router.get('/', async (req: Request, res: Response) => {
  // Fetch all platforms in parallel — failures are safely caught per-source
  const [lcList, ccList, cfList, acList, heList, gfgList] = await Promise.all([
    fetchLeetCodeContests(),
    fetchCodeChefContests(),
    fetchCodeforcesContests(),
    fetchAtCoderContests(),
    fetchHackerEarthContests(),
    fetchGFGContests(),
  ]);

  const allContests: ContestItem[] = [
    ...lcList,
    ...ccList,
    ...cfList,
    ...acList,
    ...heList,
    ...gfgList,
  ];

  // De-duplicate by id
  const seen = new Set<string>();
  const deduped = allContests.filter(c => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });

  // Sort ascending by startTime
  deduped.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  console.log(`[contests] Returning ${deduped.length} contests: LC:${lcList.length} CC:${ccList.length} CF:${cfList.length} AC:${acList.length} HE:${heList.length} GFG:${gfgList.length}`);

  res.json({ contests: deduped, total: deduped.length });
});

export default router;
