import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { findSavedShow, type Household } from '../lib/household';
import { unsavedMatches } from '../lib/related';
import type { Show } from '../lib/tv';
import { Artwork, Button } from './shared';

function label(show: Show) {
  return show.title + (show.firstAirYear ? ' (' + show.firstAirYear + ')' : '');
}

export function MoreLike({ seed, state, onAdd }: {
  seed: Show;
  state: Household;
  onAdd: (show: Show) => void;
}) {
  const id = useId();
  const [results, setResults] = useState<Show[]>([]);
  const [message, setMessage] = useState('');
  // Filter against saves committed during the request, then keep the displayed batch stable.
  const latest = useRef(state);
  useLayoutEffect(() => { latest.current = state; }, [state]);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function toggle() {
    if (message) {
      active.current?.abort();
      active.current = null;
      setMessage('');
      setResults([]);
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setMessage('Looking for related shows…');
    try {
      const response = await fetch('/api/tv/related?id=' + encodeURIComponent(seed.id.slice(5)), {
        signal: controller.signal
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted) return;
      const matches = unsavedMatches(latest.current, data.results);
      setResults(matches);
      setMessage(matches.length ? 'Related shows from TMDB. Age suitability unknown.'
        : 'No more matches. Try another TV search.');
    } catch {
      if (!controller.signal.aborted) setMessage('Related shows unavailable. You can still search above.');
    }
  }

  return <div className="more-like">
    <Button aria-expanded={!!message} aria-controls={id} onClick={toggle}>
      {message ? 'Hide suggestions' : 'More like this'}
      <span className="sr-only"> for {label(seed)}</span>
    </Button>
    <div id={id}>
      <p role="status" className="small">{message}</p>
      {results.length > 0 && <ul className="search-results" aria-label={'More like ' + label(seed)}>
        {results.map(show => {
          const saved = !!findSavedShow(state, show);
          return <li key={show.id} className="search-result">
            <Artwork show={show} className="result-art" source={show.artwork?.at(-1)} />
            <div className="result-copy">
              <h3>{label(show)}</h3>
              <Button aria-disabled={saved} aria-label={(saved ? 'Added ' : 'Add ') + label(show)}
                onClick={() => { if (!saved) onAdd(show); }}>{saved ? 'Added' : 'Add'}</Button>
            </div>
          </li>;
        })}
      </ul>}
    </div>
  </div>;
}
