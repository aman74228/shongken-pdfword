// Every internal link and asset goes through here so the site works under a sub-path today
// and at the root of a domain later.
const base = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + '/';

export function url(path = ''): string {
  return base + path.replace(/^\/+/, '');
}
