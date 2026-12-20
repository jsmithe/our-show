import { useEffect, useRef, useState, type FormEvent } from 'react';
import { findSavedShow, manualChannel, manualShow, type Household } from '../lib/household';
import { titleWithYear, type Show } from '../lib/tv';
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

export default function Browse({ familyBrowse, state, onAdd, onFinish, onRestore }: {
  familyBrowse: boolean;
  state: Household;
  onAdd: (show: Show) => void;
  onFinish: () => void;
  onRestore: (file: File) => Promise<string>;
}) {
  const [query, setQuery] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [manualMessage, setManualMessage] = useState('');
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const [family, setFamily] = useState<Search>({ status: 'idle' });
  const browsing = family.status !== 'idle';
  const input = useRef<HTMLInputElement>(null);
  const manual = useRef<HTMLDetailsElement>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function backToSearch() {
    active.current?.abort();
    setFamily({ status: 'idle' });
    input.current?.focus();
  }

  async function browseFamily() {
    active.current?.abort();
    const request = new AbortController();
    active.current = request;
    if (search.status === 'loading') setSearch({ status: 'idle' });
    setFamily({ status: 'loading' });
    try {
      const response = await fetch('/api/tv/family', { signal: request.signal });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data?.results)) throw new Error();
      if (!request.signal.aborted) setFamily({ status: 'done', results: data.results });
    } catch {
      if (!request.signal.aborted) setFamily({ status: 'error', message: 'Browse is unavailable. Try TV search.' });
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFamily({ status: 'idle' });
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
      if (!results?.length && manual.current) manual.current.open = true;
      if (!results) {
        setSearch({ status: 'error', message: typeof data?.error === 'string' ? data.error : 'TV search is unavailable. Try again or add a show manually.' });
        return;
      }
      setSearch({ status: 'done', results });
    } catch {
      if (!request.signal.aborted) {
        if (manual.current) manual.current.open = true;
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
    setManualMessage(show.title + ' was added to your shelf.');
  }

  const savedCount = Object.keys(state.shelf).length;
  const status = search.status === 'loading' ? 'Searching for TV shows…'
    : search.status === 'error' ? search.message
    : search.status === 'done' ? (search.results.length
      ? `${search.results.length} TV ${search.results.length === 1 ? 'result' : 'results'}`
      : 'No TV shows found. Check the spelling or try one distinctive word from the title.')
    : '';

  function addButton(show: Show) {
    const added = !!findSavedShow(state, show);
    return <Button aria-label={(added ? 'Added ' : 'Add ') + titleWithYear(show)} aria-disabled={added}
      onClick={() => { if (!added) onAdd(show); }}>
      <Icon name={added ? 'check' : 'plus'} />{added ? 'Added' : 'Add'}
    </Button>;
  }

  function cards(results: Show[], name: string) {
    return <ul className="search-results" aria-label={name}>{results.map(show =>
      <li className="search-result" key={show.id}>
        <Artwork show={show} className="result-art" source={show.artwork?.at(-1)} />
        <div className="result-copy">
          <h2>{show.title}</h2>
          <p className="small">{show.firstAirYear ? show.firstAirYear + ' · ' : ''}Availability unknown</p>
          {show.overview && <p className="result-overview">{show.overview}</p>}
          {addButton(show)}
        </div>
      </li>
    )}</ul>;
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
            setFamily({ status: 'idle' });
            setSearch({ status: 'idle' });
            setManualMessage('');
            setQuery(event.currentTarget.value);
            setManualTitle(event.currentTarget.value);
          }} />
      </label>
      <Button type="submit" className="primary">Search</Button>
    </form>
    <p className="search-status small" role="status">{!browsing && status}</p>
    {familyBrowse && <>
      <button type="button" className="text-button" aria-expanded={browsing}
        onClick={browsing ? backToSearch : browseFamily}>
        {browsing ? 'Back to search' : 'Browse Kids & family'}
      </button>
      <p className="search-status small" role="status">
        {family.status === 'loading' && 'Loading shows…'}
        {family.status === 'error' && family.message}
        {family.status === 'done' && (family.results.length
          ? 'Kids & family · TMDB genres only. Age suitability unknown.'
          : 'No shows found. Try TV search.')}
      </p>
      {family.status === 'done' && family.results.length > 0 && <>
        {cards(family.results, 'Kids & family')}
        <button type="button" className="text-button" onClick={backToSearch}>Back to search</button>
      </>}
    </>}
    <details ref={manual} className="manual-add">
      <summary>Add a show manually</summary>
      <form onSubmit={addManual}>
        <label className="field">TV show title
          <input value={manualTitle} maxLength={120}
            onChange={event => {
              setManualTitle(event.currentTarget.value);
              setManualMessage('');
            }} />
        </label>
        <Button type="submit">Add to shelf</Button>
        <p className="small" role="status">{manualMessage}</p>
      </form>
    </details>
    <AddChannel state={state} onAdd={onAdd} />
    {!browsing && search.status === 'done' && search.results.length > 0 && cards(search.results, 'Search results')}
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
