// Every list a page can show. Adding a source = adding its ListInfo here and its fetcher in
// scripts/trends/update.ts. Google Trends goes here when access is approved.
import type { ListInfo } from '../types.ts';
import { WIKI_LISTS } from './wikimedia.ts';
import { YT_LISTS } from './youtube.ts';

export const LISTS: ListInfo[] = [...WIKI_LISTS, ...YT_LISTS];
export const listInfo = (id: string) => LISTS.find((l) => l.id === id);
