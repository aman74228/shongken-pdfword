// One polite HTTP client for every source: one request at a time, a pause between requests,
// a descriptive User-Agent with a contact link, and retries with back-off on 429 and 5xx.
// Errors never print the URL, because a URL can carry an API key.

export type Fetcher = (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ status: number; json: () => Promise<any> }>;

export interface HttpOptions {
  userAgent: string;
  /** Milliseconds between requests. */
  pauseMs?: number;
  fetcher?: Fetcher;
  log?: (msg: string) => void;
  /** Extra headers for a URL (an API token). Never logged. */
  authFor?: (url: string) => Record<string, string> | undefined;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, label: string) {
    super(`${label}: HTTP ${status}`);
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function makeHttp(opts: HttpOptions) {
  const fetcher: Fetcher = opts.fetcher ?? ((u, i) => fetch(u, i) as any);
  const pause = opts.pauseMs ?? 1100;
  let last = 0;
  let count = 0;
  /** GET JSON. `label` is what errors and logs show instead of the URL. Returns null on 404. */
  async function getJson(url: string, label: string): Promise<any | null> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = last + pause - Date.now();
      if (wait > 0 && opts.fetcher === undefined) await sleep(wait);
      last = Date.now();
      count++;
      let res;
      try {
        // A stuck request must never stall the daily job.
        res = await fetcher(url, { headers: { 'User-Agent': opts.userAgent, 'Api-User-Agent': opts.userAgent, Accept: 'application/json', ...(opts.authFor?.(url) ?? {}) }, signal: AbortSignal.timeout(30000) });
      } catch {
        opts.log?.(`${label}: no answer, retry ${attempt + 1}`);
        if (opts.fetcher === undefined) await sleep(5000 * 2 ** attempt);
        continue;
      }
      if (res.status === 200) return res.json();
      if (res.status === 404) return null;
      if (res.status === 429 || res.status >= 500) {
        opts.log?.(`${label}: HTTP ${res.status}, waiting before retry ${attempt + 1}`);
        if (opts.fetcher === undefined) await sleep(5000 * 2 ** attempt);
        continue;
      }
      throw new HttpError(res.status, label);
    }
    throw new HttpError(0, `${label} (gave up after retries)`);
  }
  return { getJson, get requests() { return count; } };
}
export type Http = ReturnType<typeof makeHttp>;
