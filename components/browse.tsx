import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { findSavedShow, manualChannel, manualShow, type Household } from '../lib/household';
import { titleWithYear, type Show } from '../lib/tv';
import { MoreLike } from './more-like';
import { BackupControls } from './household-settings';
import { Artwork, Button, Icon } from './shared';

type Search = { status: 'idle' | 'loading' }
  | { status: 'error'; message: string }
  | { status: 'done'; results: Show[] };

function AddChannel({ state, onAdd }: { state: Household; onAdd: (show: Show) => void }) {
  const [message, setMessage] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const channel = manualChannel(String(data.get('channelName')), String(data.get('channelLink')));
    if (typeof channel === 'string') {
      setMessage(channel);
      return;
    }
    const saved = findSavedShow(state, channel);
    if (saved) {
      setMessage(saved.title + ' is already on your shelf.');
      return;
    }
    onAdd(channel);
    form.reset();
    setMessage(channel.title + ' was added to your shelf.');
  }

  return <details className="manual-add channel-add">
    <summary>Add a YouTube channel</summary>
    <form onSubmit={submit} onChange={() => setMessage('')}>
      <label className="field">Channel name
        <input name="channelName" maxLength={120} required />
      </label>
      <label className="field">Channel link or @handle (optional)
        <input name="channelLink" maxLength={512} autoCapitalize="none" spellCheck={false} />
      </label>
      <Button type="submit">Add to shelf</Button>
      <p className="small" role="status">{message}</p>
    </form>
  </details>;
}

export default function Browse({ moreLike, state, onAdd, onFinish, onRestore }: {
  moreLike: boolean;
  state: Household;
  onAdd: (show: Show) => void;
  onFinish: () => void;
  onRestore: (file: File) => Promise<string>;
}) {
  const [query, setQuery] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualMessage, setManualMessage] = useState('');
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const manual = useRef<HTMLDetailsElement>(null);
  const autoOpened = useRef(false);
  const manualEdited = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const shortcut = useRef<HTMLButtonElement>(null);
  const [lastAdded, setLastAdded] = useState<string>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function revealShortcut(onFocus = false) {
    const button = shortcut.current;
    if (!button) return;
    // Keep the focus outline above either sticky footer without moving focus off Add.
    const footer = document.querySelector('.catalog-footer, nav:not([hidden])');
    const bottom = footer?.getBoundingClientRect().top ?? window.innerHeight;
    const outline = 6;
    // On a preview save, reveal both next steps if Add can stay visible too.
    const related = moreLike && !onFocus
      ? button.closest('.search-result')?.querySelector('.more-like > button')
      : null;
    const add = button.previousElementSibling;
    const target = related && add &&
      related.getBoundingClientRect().bottom - add.getBoundingClientRect().top + 2 * outline <= bottom
      ? related : button;
    const overlap = target.getBoundingClientRect().bottom - bottom;
    if (overlap > 0 || (onFocus && overlap + outline > 0)) {
      window.scrollBy({ top: Math.ceil(overlap + outline), behavior: 'instant' });
    }
  }

  useLayoutEffect(() => revealShortcut(), [lastAdded]);

  function searchAgain() {
    input.current?.focus();
    input.current?.select();
  }

  function openFallback() {
    if (!manual.current || manual.current.open) return;
    autoOpened.current = !manualEdited.current;
    manual.current.open = true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLastAdded(undefined);
    const title = query.trim();
    active.current?.abort();
    if (title.length < 2) {
      setSearch({ status: 'error', message: 'Enter at least two characters to search.' });
      return;
    }

    const request = new AbortController();
    active.current = request;
    setManualMessage('');
    setSearch({ status: 'loading' });
    setManualTitle(current => current || title);
    try {
      const response = await fetch('/api/tv/search?' + new URLSearchParams({ q: title }), { signal: request.signal });
      const data = await response.json();
      if (request.signal.aborted) return;
      const results = response.ok && Array.isArray(data?.results) ? data.results : null;
      if (!results?.length) openFallback();
      else if (autoOpened.current && manual.current && !manual.current.contains(document.activeElement)) {
        manual.current.open = false;
        autoOpened.current = false;
      }
      if (!results) {
        setSearch({ status: 'error', message: typeof data?.error === 'string' ? data.error : 'TV search is unavailable. Try again or add a show manually.' });
        return;
      }
      setSearch({ status: 'done', results });
    } catch {
      if (!request.signal.aborted) {
        openFallback();
        setSearch({ status: 'error', message: 'TV search couldn’t connect. Try again or add a show manually.' });
      }
    }
  }

  function addManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const show = manualShow(manualTitle);
    if (!show) {
      setManualMessage('Enter a show title between 1 and 120 characters.');
      return;
    }
    if (findSavedShow(state, show)) {
      setManualMessage(show.title + ' is already on your shelf.');
      return;
    }
    onAdd(show);
    setManualTitle('');
    manualEdited.current = false;
    setManualMessage(show.title + ' was added to your shelf.');
  }

  const savedCount = Object.keys(state.shelf).length;
  const status = search.status === 'loading' ? 'Searching for TV shows…'
    : search.status === 'error' ? search.message
    : search.status === 'done' ? (search.results.length
      ? `${search.results.length} TV ${search.results.length === 1 ? 'result' : 'results'}`
      : 'No TV shows found. Check the spelling or try one distinctive word from the title.')
    : '';

  function resultActions(show: Show, seedId?: string) {
    // The same series can appear in search and in multiple suggestion lists.
    const row = seedId ? seedId + '/' + show.id : show.id;
    const added = !!findSavedShow(state, show);
    return <>
      <Button aria-label={(added ? 'Added ' : 'Add ') + titleWithYear(show)} aria-disabled={added}
        onClick={() => {
          if (added) return;
          onAdd(show);
          setLastAdded(row);
        }}>
        {!seedId && <Icon name={added ? 'check' : 'plus'} />}{added ? 'Added' : 'Add'}
      </Button>
      {added && lastAdded === row && (
        <button ref={shortcut} className="text-button" type="button"
          onFocus={() => revealShortcut(true)} onClick={searchAgain}>
          Search for another
        </button>
      )}
    </>;
  }

  return <>
    <h1>Add our shows</h1>
    <p className="intro">Search for a show your family knows.</p>
    <form role="search" className="tv-search" onSubmit={submit}>
      <label className="search">
        <Icon name="search" /><span className="sr-only">Search TV shows</span>
        <input ref={input} type="search" placeholder="Search TV shows" value={query}
          maxLength={120} enterKeyHint="search" onChange={event => {
            active.current?.abort();
            setSearch({ status: 'idle' });
            setManualMessage('');
            const next = event.currentTarget.value;
            setQuery(next);
            if (!manualEdited.current) setManualTitle(next);
          }} />
      </label>
      <Button type="submit" className="primary">Search</Button>
    </form>
    <p className="search-status small" role="status">{status}</p>
    <details ref={manual} className="manual-add">
      <summary onClick={() => { autoOpened.current = false; }}>Add a show manually</summary>
      <form onSubmit={addManual}>
        <label className="field">TV show title
          <input value={manualTitle} maxLength={120}
            onChange={event => {
              autoOpened.current = false;
              manualEdited.current = !!event.currentTarget.value;
              setManualTitle(event.currentTarget.value);
              setManualMessage('');
            }} />
        </label>
        <Button type="submit">Add to shelf</Button>
        <p className="small" role="status">{manualMessage}</p>
      </form>
    </details>
    <AddChannel state={state} onAdd={onAdd} />
    {search.status === 'done' && search.results.length > 0 && <ul className="search-results" aria-label="Search results">{search.results.map(show =>
      <li className="search-result" key={show.id}>
        <Artwork show={show} className="result-art" source={show.artwork?.at(-1)} />
        <div className="result-copy">
          <h2>{show.title}</h2>
          <p className="small">{show.firstAirYear ? show.firstAirYear + ' · ' : ''}Availability unknown</p>
          {show.overview && <p className="result-overview">{show.overview}</p>}
          {resultActions(show)}
        </div>
        {moreLike && Object.hasOwn(state.shelf, show.id) && show.id.startsWith('tmdb:') &&
          <MoreLike seed={show} state={state} renderActions={resultActions} />}
      </li>
    )}</ul>}
    {state.onboarding !== 'done' && <>
      <BackupControls onImport={onRestore} />
      <div className="catalog-footer">
        <Button className="primary wide" onClick={onFinish}>
          {savedCount ? `Go to Tonight · ${savedCount} saved` : 'Continue with an empty shelf'}
        </Button>
      </div>
    </>}
  </>;
}
