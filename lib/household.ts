import { youtubeChannelUrl } from './youtube.ts';
import catalog from './sample-catalog.json' with { type: 'json' };
import { isTmdbImage, record, type Show } from './tv.ts';

export const legacyKey = 'our-show-v1';
export const storageKey = 'our-show-v2';
export { services } from './watch-availability.ts';
export const preferences = { unknown: 'Unknown', love: 'Love it', okay: 'It’s okay', dislike: 'No thanks' };
export const watchStates = { unknown: 'Unknown', started: 'Started', finished: 'Finished' };

export type Preference = keyof typeof preferences;
export type Progress = keyof typeof watchStates;
export type Viewer = { id: number; name: string };
export type ShelfEntry = {
  preferences: Record<number, Preference>;
  progress: Record<number, Progress>;
};
export type Household = {
  onboarding: 'browse' | 'done';
  services: string[];
  viewers: Viewer[];
  nextViewer: number;
  watching: number[];
  shelf: Record<string, ShelfEntry>;
  titles: Record<string, Show>;
  // Keep manual titles readable by older v2 clients. Null identifies a name-only channel.
  youtubeChannels?: Record<string, string | null>;
  tonight: { day: string; passed: string[]; pick: string | null };
};

const sampleShows: Show[] = catalog.map(({ kind, artwork, ...show }) => ({
  ...show,
  kind: kind === 'channel' ? 'channel' : undefined,
  artwork: artwork?.map(path => path.replace(/^\./, ''))
}));
const sampleById = new Map(sampleShows.map(show => [show.id, show]));
export const starterShows = ['mock-1', 'mock-11', 'mock-12', 'mock-3']
  .map(id => sampleById.get(id)!);
const titleId = /^(?:mock-\d+|sample-[a-z0-9-]+|tmdb:[1-9]\d*|manual:[a-f0-9]{32})$/;

export function localDay(now = new Date()): string {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-');
}

export function emptyHousehold(day = localDay()): Household {
  return {
    onboarding: 'browse',
    services: [],
    viewers: [{ id: 1, name: 'Viewer 1' }, { id: 2, name: 'Viewer 2' }],
    nextViewer: 3,
    watching: [1, 2],
    shelf: {},
    titles: {},
    tonight: { day, passed: [], pick: null }
  };
}

export function forLocalDay(state: Household, day = localDay()): Household {
  if (state.tonight.day === day) return state;
  return { ...state, tonight: { day, passed: [], pick: null } };
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

function viewer(value: unknown): value is Viewer {
  return record(value) && typeof value.id === 'number' && Number.isSafeInteger(value.id)
    && value.id > 0 && typeof value.name === 'string' && !!value.name.trim();
}

function entry(value: unknown): value is ShelfEntry {
  return record(value) && record(value.preferences) && record(value.progress)
    && Object.values(value.preferences).every(item => typeof item === 'string' && Object.hasOwn(preferences, item))
    && Object.values(value.progress).every(item => typeof item === 'string' && Object.hasOwn(watchStates, item));
}

function storedTitle(id: string, value: unknown): boolean {
  if (!titleId.test(id) || !record(value) || value.id !== id || value.service !== undefined
    || typeof value.title !== 'string' || !value.title.trim() || value.title.length > 200) return false;

  if (value.kind === 'channel') {
    return id.startsWith('manual:') && value.title.length <= 120
      && value.firstAirYear === undefined && value.overview === undefined && value.artwork === undefined
      && (value.channelUrl === undefined || (typeof value.channelUrl === 'string'
        && youtubeChannelUrl(value.channelUrl) === value.channelUrl));
  }

  return (id.startsWith('tmdb:') || id.startsWith('manual:')) && value.channelUrl === undefined
    && (value.firstAirYear === undefined || (typeof value.firstAirYear === 'string' && /^\d{4}$/.test(value.firstAirYear)))
    && (value.overview === undefined || (typeof value.overview === 'string' && value.overview.length <= 2000))
    && (value.artwork === undefined || (strings(value.artwork) && value.artwork.length <= 2 && value.artwork.every(isTmdbImage)))
    && value.kind === undefined;
}

/** Read the deployed POC's record or the current format without mutating either. */
export function decodeHousehold(raw: string, day = localDay()): Household | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!record(parsed) || typeof parsed.onboarding !== 'string' || !['services', 'browse', 'done'].includes(parsed.onboarding)
      || !strings(parsed.services) || !Array.isArray(parsed.viewers) || !parsed.viewers.length
      || !parsed.viewers.every(viewer) || !Number.isSafeInteger(parsed.nextViewer)
      || !Array.isArray(parsed.watching) || !parsed.watching.length || !record(parsed.shelf)
      || !Object.entries(parsed.shelf).every(([id, value]) => titleId.test(id) && entry(value))
      || !record(parsed.tonight) || typeof parsed.tonight.day !== 'string'
      || !strings(parsed.tonight.passed) || !parsed.tonight.passed.every(id => Object.hasOwn(parsed.shelf as object, id))
      || (parsed.tonight.pick !== null && (typeof parsed.tonight.pick !== 'string' || !Object.hasOwn(parsed.shelf, parsed.tonight.pick)))) {
      return null;
    }

    const viewers = parsed.viewers as Viewer[];
    const viewerIds = new Set(viewers.map(item => item.id));
    if (viewers.length !== viewerIds.size || !viewers.every(item => item.id < Number(parsed.nextViewer))
      || !parsed.watching.every(id => viewerIds.has(id)) || new Set(parsed.watching).size !== parsed.watching.length) {
      return null;
    }

    const titles = parsed.titles === undefined ? {} : parsed.titles;
    if (!record(titles) || !Object.entries(titles).every(([id, value]) => storedTitle(id, value))
      || !Object.keys(parsed.shelf).every(id => sampleById.has(id) || Object.hasOwn(titles, id))) return null;
    const onboarding = parsed.onboarding === 'done' ? 'done' : 'browse';
    const state = { ...parsed, onboarding, titles } as Household;
    const channels: Record<string, string | null> = {};
    // Accept the initial PR's inline records as well as old backups without metadata.
    for (const [id, show] of Object.entries(state.titles)) {
      if (show.kind !== 'channel') continue;
      state.titles[id] = { id, title: show.title };
      if (Object.hasOwn(state.shelf, id)) channels[id] = show.channelUrl ?? null;
    }
    if (record(state.youtubeChannels)) {
      for (const [id, url] of Object.entries(state.youtubeChannels)) {
        // An older client can remove a title without knowing about this map.
        if (!Object.hasOwn(state.shelf, id)) continue;
        if (!id.startsWith('manual:') && sampleById.get(id)?.kind !== 'channel') continue;
        // A broken optional link must not hide the channel or the rest of the household.
        channels[id] = typeof url === 'string' ? youtubeChannelUrl(url) ?? null : null;
      }
    }
    if (Object.keys(channels).length) state.youtubeChannels = channels;
    else delete state.youtubeChannels;
    return forLocalDay(state, day);
  } catch {
    return null;
  }
}

export function loadHousehold(storage: Pick<Storage, 'getItem'>, day = localDay()) {
  const current = storage.getItem(storageKey);
  const raw = current ?? storage.getItem(legacyKey);
  if (raw === null) return { current, state: emptyHousehold(day), unreadable: false };
  const state = decodeHousehold(raw, day);
  return { current, state: state ?? emptyHousehold(day), unreadable: !state };
}

// Re-read even when a storage event is queued. localStorage has no atomic compare-and-set.
export function syncHousehold(storage: Pick<Storage, 'getItem' | 'setItem'>,
  expected: string | null, pending?: Household, day = localDay()) {
  const current = storage.getItem(storageKey);
  if (current !== expected) {
    // Never echo another tab's write, revive a deleted record or overwrite unreadable data.
    return { current, incoming: current === null ? emptyHousehold(day) : decodeHousehold(current, day) };
  }
  if (!pending) return { current };
  const next = JSON.stringify(pending);
  if (next !== current) storage.setItem(storageKey, next);
  return { current: next };
}

export function showById(state: Household, id: string | null | undefined): Show | undefined {
  if (!id) return undefined;
  const show = sampleById.get(id) ?? state.titles[id];
  const url = state.youtubeChannels?.[id];
  if (!show || url === undefined) return show;
  return { ...show, kind: 'channel', ...(url && { channelUrl: url }) };
}

export function shelfShows(state: Household): Show[] {
  return [...sampleShows, ...Object.values(state.titles)]
    .filter(show => Object.hasOwn(state.shelf, show.id))
    .map(show => showById(state, show.id)!);
}

function normalizedTitle(title: string): string {
  return title.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

export function findSavedShow(state: Household, show: Show): Show | undefined {
  if (Object.hasOwn(state.shelf, show.id)) return showById(state, show.id);
  if (show.kind === 'channel') {
    return shelfShows(state).find(saved => saved.kind === 'channel'
      && (normalizedTitle(saved.title) === normalizedTitle(show.title)
        || (!!show.channelUrl && show.channelUrl === saved.channelUrl)));
  }

  // External IDs distinguish remakes. For entries without one, compare the title and known year.
  return shelfShows(state).find(saved =>
    saved.kind !== 'channel' && !(show.id.startsWith('tmdb:') && saved.id.startsWith('tmdb:'))
    && normalizedTitle(saved.title) === normalizedTitle(show.title)
    && (!saved.firstAirYear || !show.firstAirYear || saved.firstAirYear === show.firstAirYear)
  );
}

export function addShow(state: Household, show: Show): Household {
  if (findSavedShow(state, show)) return state;
  const channel = show.kind === 'channel';
  const title = channel ? { id: show.id, title: show.title } : show;
  return {
    ...state,
    titles: sampleById.has(show.id) ? state.titles : { ...state.titles, [show.id]: title },
    ...(channel && { youtubeChannels: { ...state.youtubeChannels, [show.id]: show.channelUrl ?? null } }),
    shelf: { ...state.shelf, [show.id]: { preferences: {}, progress: {} } }
  };
}

export function manualShow(title: string): Show | null {
  const cleaned = title.trim().replace(/\s+/gu, ' ');
  if (!cleaned || cleaned.length > 120) return null;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
  return { id: 'manual:' + id, title: cleaned };
}

export function manualChannel(name: string, link = ''): Show | string {
  const show = manualShow(name);
  if (!show) return 'Enter a channel name between 1 and 120 characters.';
  const channelUrl = youtubeChannelUrl(link);
  if (link.trim() && !channelUrl) return 'Enter a YouTube channel link or @handle, or leave it blank.';
  return { ...show, kind: 'channel', ...(channelUrl && { channelUrl }) };
}

export function linkChannel(state: Household, id: string, input: string): Household | string {
  const show = showById(state, id);
  if (!Object.hasOwn(state.shelf, id) || show?.kind !== 'channel') return 'Choose a saved channel.';
  const url = youtubeChannelUrl(input);
  if (!url) return 'Enter a YouTube channel link or @handle.';
  if (shelfShows(state).some(other => other.id !== id && other.channelUrl === url)) {
    return 'Another channel already uses this link.';
  }
  return { ...state, youtubeChannels: { ...state.youtubeChannels, [id]: url } };
}

export function removeShow(state: Household, id: string): Household {
  const { [id]: removedEntry, ...shelf } = state.shelf;
  const { [id]: removedTitle, ...titles } = state.titles;
  const { youtubeChannels = {}, ...rest } = state;
  const { [id]: removedLink, ...channels } = youtubeChannels;
  return {
    ...rest, titles, shelf,
    ...(Object.keys(channels).length && { youtubeChannels: channels }),
    tonight: {
      ...state.tonight,
      pick: state.tonight.pick === id ? null : state.tonight.pick,
      passed: state.tonight.passed.filter(passed => passed !== id)
    }
  };
}

// The other tab may have removed either ID since the control was rendered.
export function updateViewerHistory(state: Household, id: string, viewer: number,
  edit: { preference: Preference } | { progress: Progress }): Household {
  if (!Object.hasOwn(state.shelf, id) || !state.viewers.some(item => item.id === viewer)) return state;
  const entry = state.shelf[id];
  const updated = 'preference' in edit
    ? { ...entry, preferences: { ...entry.preferences, [viewer]: edit.preference } }
    : { ...entry, progress: { ...entry.progress, [viewer]: edit.progress } };
  return { ...state, shelf: { ...state.shelf, [id]: updated } };
}

export function removeViewer(state: Household, id: number): Household {
  if (state.viewers.length <= 1) return state;
  const viewers = state.viewers.filter(viewer => viewer.id !== id);
  const watching = state.watching.filter(viewer => viewer !== id);
  const shelf = Object.fromEntries(Object.entries(state.shelf).map(([key, saved]) => {
    const { [id]: removedPreference, ...preferences } = saved.preferences;
    const { [id]: removedProgress, ...progress } = saved.progress;
    return [key, { preferences, progress }];
  }));
  return { ...state, viewers, shelf, watching: watching.length ? watching : [viewers[0].id] };
}

function fit(state: Household, show: Show) {
  const values = state.watching.map(id => state.shelf[show.id].preferences[id] ?? 'unknown');
  return {
    show,
    dislikes: values.filter(value => value === 'dislike').length,
    unknowns: values.filter(value => value === 'unknown').length,
    loves: values.filter(value => value === 'love').length
  };
}

export function rankedShows(state: Household) {
  return shelfShows(state).filter(show => !state.tonight.passed.includes(show.id))
    .map(show => fit(state, show))
    .sort((a, b) => a.dislikes - b.dislikes || a.unknowns - b.unknowns || b.loves - a.loves);
}

export function fitMessage(state: Household, { show, dislikes, unknowns, loves }: ReturnType<typeof fit>) {
  const count = state.watching.length;
  if (dislikes === count) return count === 1 ? 'This viewer usually passes.' : 'Everyone watching usually passes.';
  if (dislikes) return count === 2 && loves === 1
    ? 'One loves it. One usually passes.'
    : `${dislikes} of ${count} viewers usually pass.`;
  if (unknowns) return unknowns === count ? 'A familiar pick. Preferences are still open.'
    : `${unknowns} of ${count} preferences still unknown.`;
  if (loves === count) return count === 1 ? 'A favorite for this viewer.' : 'Everyone watching loves it.';
  if (state.watching.every(id => state.shelf[show.id].progress[id] === 'finished')) return count === 1
    ? 'A familiar rewatch.' : 'A familiar rewatch everyone is okay with.';
  return count === 1 ? 'This viewer is okay with it.' : 'Everyone watching is okay with this pick.';
}

type Decision = { action: 'pass' | 'confirm'; id: string } | { action: 'undo' | 'reopen' };

export function changeDecision(state: Household, decision: Decision, day = localDay()): Household {
  const current = forLocalDay(state, day);
  if (current !== state) return current; // The visible options belonged to yesterday.
  const { tonight } = state;
  if (decision.action === 'reopen') return { ...state, tonight: { ...tonight, pick: null } };
  if (tonight.pick) return state;
  if (decision.action === 'undo') {
    return { ...state, tonight: { ...tonight, passed: tonight.passed.slice(0, -1) } };
  }
  if (!('id' in decision) || !Object.hasOwn(state.shelf, decision.id) || tonight.passed.includes(decision.id)) return state;
  return {
    ...state,
    tonight: decision.action === 'pass'
      ? { ...tonight, passed: [...tonight.passed, decision.id] }
      : { ...tonight, pick: decision.id }
  };
}
