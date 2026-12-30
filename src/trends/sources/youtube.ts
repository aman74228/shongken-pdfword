// YouTube Data API v3: videos.list, chart=mostPopular, regionCode=IN (1 quota unit per call).
// The key comes only from the YOUTUBE_API_KEY environment variable (a GitHub Actions secret).
// Without it this source is skipped. YouTube's terms limit how long API data may be stored,
// so YouTube rows are deleted after KEEP_DAYS and every item links back to YouTube.
import type { DayList, ListInfo } from '../types.ts';
import type { Http } from '../http.ts';
import { keepRows } from '../config.ts';

export const YT_KEEP_DAYS = 30;

/** YouTube's own video categories we ask for, besides the overall chart. */
export const YT_CATEGORIES: { id: string; name: string }[] = [
  { id: '10', name: 'Music' },
  { id: '17', name: 'Sports' },
  { id: '20', name: 'Gaming' },
  { id: '24', name: 'Entertainment' },
  { id: '28', name: 'Science and technology' },
];

const ytInfo = (id: string, what: string): ListInfo => ({
  id,
  source: 'youtube',
  measure: `trending on YouTube in India${what}`,
  badge: 'YouTube, India',
  credit: 'Data from YouTube',
  linkFor: (key) => `https://www.youtube.com/watch?v=${encodeURIComponent(key)}`,
  keepDays: YT_KEEP_DAYS,
});

export const YT_LISTS: ListInfo[] = [ytInfo('yt-in', ''), ...YT_CATEGORIES.map((c) => ytInfo(`yt-in-${c.id}`, ` (${c.name})`))];

export async function fetchYouTubeDay(http: Http, key: string | undefined): Promise<{ lists: DayList[]; failed: string[]; skipped: boolean }> {
  if (!key) return { lists: [], failed: [], skipped: true };
  const lists: DayList[] = [];
  const failed: string[] = [];
  for (const cat of [undefined, ...YT_CATEGORIES.map((c) => c.id)]) {
    const list = cat ? `yt-in-${cat}` : 'yt-in';
    const params = new URLSearchParams({ part: 'snippet,statistics', chart: 'mostPopular', regionCode: 'IN', maxResults: '50', key });
    if (cat) params.set('videoCategoryId', cat);
    try {
      const j = await http.getJson(`https://www.googleapis.com/youtube/v3/videos?${params}`, list);
      if (!j) { failed.push(list); continue; }
      const rows = (j.items ?? []).slice(0, keepRows('yt')).map((v: any) => ({
        key: String(v.id),
        // Lifetime views at fetch time. Trend maths turns these into views gained per day.
        value: Number(v.statistics?.viewCount ?? 0),
        meta: {
          title: String(v.snippet?.title ?? ''),
          channel: String(v.snippet?.channelTitle ?? ''),
          thumb: String(v.snippet?.thumbnails?.medium?.url ?? v.snippet?.thumbnails?.default?.url ?? ''),
          ytCategory: String(v.snippet?.categoryId ?? ''),
          published: String(v.snippet?.publishedAt ?? ''),
        },
      }));
      lists.push({ list, rows });
    } catch {
      failed.push(list);
    }
  }
  return { lists, failed, skipped: false };
}
