import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { type Household } from '../lib/household';
import { unsavedMatches } from '../lib/related';
import { titleWithYear, type Show } from '../lib/tv';
import { Artwork, Button } from './shared';

const messages = {
  closed: '',
  loading: 'Looking for related shows…',
  retrying: 'Looking for related shows again…',
  ready: 'Related shows from TMDB. Age suitability unknown.',
  empty: 'No more matches. Try another TV search.',
  failed: 'Related shows unavailable.'
};

export function MoreLike({ seed, state, renderActions }: {
  seed: Show;
  state: Household;
  renderActions: (show: Show, seedId: string) => ReactNode;
}) {
  const id = useId();
  const [results, setResults] = useState<Show[]>([]);
  const [status, setStatus] = useState<keyof typeof messages>('closed');
  const expanded = status !== 'closed';
  const trigger = useRef<HTMLButtonElement>(null);
  // Filter against saves committed during the request, then keep the displayed batch stable.
  const latest = useRef(state);
  useLayoutEffect(() => { latest.current = state; }, [state]);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function toggle() {
    if (expanded) {
      active.current?.abort();
      active.current = null;
      setStatus('closed');
      setResults([]);
      return;
    }
    void load();
  }

  async function load(retry?: HTMLButtonElement) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setStatus(retry ? 'retrying' : 'loading');
    try {
      const response = await fetch('/api/tv/related?id=' + encodeURIComponent(seed.id.slice(5)), {
        signal: controller.signal
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      const matches = unsavedMatches(latest.current, data.results);
      setResults(matches);
      setStatus(matches.length ? 'ready' : 'empty');
      // Retry disappears on success. Leave focus alone if the user moved elsewhere.
      if (retry === document.activeElement) trigger.current?.focus();
    } catch {
      if (!controller.signal.aborted) setStatus('failed');
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return <div className="more-like">
    <Button ref={trigger} aria-expanded={expanded} aria-controls={id} onClick={toggle}>
      {expanded ? 'Hide suggestions' : 'More like this'}
      <span className="sr-only"> for {titleWithYear(seed)}</span>
    </Button>
    {(status === 'failed' || status === 'retrying') &&
      <Button aria-disabled={status === 'retrying'} onClick={event => load(event.currentTarget)}>
        Retry<span className="sr-only"> for {titleWithYear(seed)}</span>
      </Button>}
    <div id={id}>
      <p role="status" className="small">{messages[status]}</p>
      {results.length > 0 && <ul className="search-results" aria-label={'More like ' + titleWithYear(seed)}>
        {results.map(show => <li key={show.id} className="search-result">
          <Artwork show={show} className="result-art" source={show.artwork?.at(-1)} />
          <div className="result-copy">
            <h3>{titleWithYear(show)}</h3>
            {renderActions(show, seed.id)}
          </div>
        </li>)}
      </ul>}
    </div>
  </div>;
}
