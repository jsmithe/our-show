import { useEffect, useRef, useState } from 'react';
import { fitMessage, localDay, rankedShows, showById, type Household } from '../lib/household';
import { titleWithYear, type Show } from '../lib/tv';
import { readWatchResponse, watchHint, watchSeriesId, type CurrentWatchAvailability } from '../lib/watch-availability';
import { Artwork, Button, CheckChoice, Icon } from './shared';

function useWatchAvailability(seriesId: number | undefined, day: string) {
  // The same keyed series can remain visible across midnight. Keep its remaining TTL.
  const validUntil = useRef(0);
  const [result, setResult] = useState<CurrentWatchAvailability>();

  useEffect(() => {
    if (seriesId === undefined) return;
    let active: AbortController | undefined;
    let timer: number | undefined;

    async function refresh(id: number) {
      const startedAt = Date.now();
      if (active || validUntil.current > startedAt) return;
      window.clearTimeout(timer);
      if (validUntil.current) setResult(undefined);
      // Resume can run before React replaces yesterday’s decision card.
      if (day !== localDay()) return;
      const controller = new AbortController();
      active = controller;
      const deadline = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch('/api/tv/watch-providers?id=' + id, { signal: controller.signal });
        if (!response.ok) return;
        const current = readWatchResponse(await response.json(), id, startedAt, Date.now());
        if (!current || controller.signal.aborted) return;
        validUntil.current = current.expiresAt;
        setResult(current);
        timer = window.setTimeout(() => void refresh(id), Math.max(0, current.expiresAt - Date.now()));
      } catch {
        // Provider failures leave the decision available with an unknown hint.
      } finally {
        window.clearTimeout(deadline);
        active = undefined;
      }
    }

    const resume = () => {
      if (document.visibilityState === 'visible') void refresh(seriesId);
    };
    const remaining = validUntil.current - Date.now();
    if (remaining > 0) timer = window.setTimeout(() => void refresh(seriesId), remaining);
    else void refresh(seriesId);
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      active?.abort();
      window.clearTimeout(timer);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [seriesId, day]);

  return result && result.expiresAt > Date.now() ? result.availability : undefined;
}

function Gallery({ show }: { show: Show }) {
  const slides = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const images = show.artwork ?? [];
  if (images.length < 2) return <Artwork show={show} className="hero-art" />;

  const label = (index: number) => `Image ${index + 1} of ${images.length}`;
  return <div role="region" aria-label={show.title + ' artwork'}>
    <div className="slides" ref={slides} onScroll={event => {
      const strip = event.currentTarget;
      const index = Math.round(strip.scrollLeft / strip.clientWidth);
      setActive(Math.min(images.length - 1, Math.max(0, index)));
    }}>
      {images.map(source => <Artwork key={source} show={show} className="hero-art" source={source} />)}
    </div>
    <div className="dots">{images.map((source, index) =>
      <button key={source} type="button" className="dot" aria-label={label(index)} aria-current={index === active}
        onClick={() => {
          const strip = slides.current!;
          strip.scrollTo({
            left: index * strip.clientWidth,
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
          });
        }} />
    )}</div>
    <p className="sr-only image-position" role="status">{label(active)}</p>
  </div>;
}

type TonightProps = {
  allowTies: boolean;
  state: Household;
  onBrowse: () => void;
  onPass: (show: Show) => void;
  onPick: (show: Show) => void;
  onUndo: (show: Show) => void;
  onReopen: () => void;
  onWatching: (id: number, checked: boolean) => void;
};

function TonightDecision({ day, show, summary, confirmed, selected, seriesId, onPick, onPass, onReopen }:
  Pick<TonightProps, 'onPick' | 'onPass' | 'onReopen'> & {
    day: string; show: Show; summary: string; confirmed: boolean; selected: string[]; seriesId?: number;
  }) {
  const availability = useWatchAvailability(seriesId, day);
  const hint = show.kind === 'channel' ? undefined : watchHint(selected, availability);
  const watchLink = availability?.link;
  const showUnknown = confirmed && seriesId !== undefined && !selected.length && !watchLink && !availability?.services.length;

  return <>
    <div className="hero-copy">
      <p>{summary}</p>
      <div className="small tonight-meta">
        {show.kind === 'channel' ? 'YouTube channel' : show.firstAirYear}
        {(hint || showUnknown) && <span aria-live="polite">{hint?.text ?? 'Availability unknown'}</span>}
      </div>
    </div>
    <div className="actions">{confirmed ? <Button onClick={onReopen}>Reopen decision</Button> : <>
      <Button className="primary" onClick={() => onPick(show)}>Let’s watch</Button>
      <Button aria-describedby="pass-help" onClick={() => onPass(show)}>Not tonight</Button>
    </>}</div>
    {!confirmed && <p id="pass-help" className="small pass-help">
      “Not tonight” skips this title for today and shows another if available. Ratings stay the same.
    </p>}
    {confirmed && show.kind === 'channel' && show.channelUrl && <div className="small watch-credit">
      <a className="watch-link" href={show.channelUrl}>Open in YouTube</a>
    </div>}
    {(watchLink || hint?.matched) && <div className="small watch-credit">
      {watchLink && <a className="watch-link" href={watchLink}
        target={confirmed ? undefined : '_blank'} rel={confirmed ? undefined : 'noopener noreferrer'}>
        Check where to watch{!confirmed && ' (new tab)'}
      </a>}
      <span>Availability data from <a href="https://www.justwatch.com/us">JustWatch</a></span>
      {!!hint?.additional.length && <details>
        <summary>More listed services</summary>
        <p>{hint.additional.join(', ')}</p>
      </details>}
    </div>}
  </>;
}

function Alternatives({ shows, onSelect }: { shows: Show[]; onSelect: (show: Show) => void }) {
  const [expanded, setExpanded] = useState(false);
  const overflow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (expanded) overflow.current?.firstElementChild?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [expanded]);

  const option = (show: Show) =>
    <Button key={show.id} onClick={() => onSelect(show)}>{titleWithYear(show)}</Button>;

  return <section className="alternatives" aria-label="Other options tonight">
    <h2>Other options tonight</h2>
    {shows.slice(0, 2).map(option)}
    {shows.length > 2 && <>
      <Button aria-expanded={expanded} aria-controls="more-options" onClick={() => setExpanded(!expanded)}>
        {expanded ? 'Show fewer options' : 'Show more options'}
      </Button>
      <div id="more-options" ref={overflow} hidden={!expanded}>{shows.slice(2).map(option)}</div>
    </>}
  </section>;
}

export default function Tonight({ allowTies, state, onBrowse, onPass, onPick, onUndo, onReopen, onWatching }: TonightProps) {
  const lastPass = showById(state, state.tonight.passed.at(-1));
  const pick = showById(state, state.tonight.pick);
  const ranked = rankedShows(state);
  const leader = ranked[0];
  const ties = allowTies ? ranked.filter(item => item.dislikes === leader.dislikes &&
    item.unknowns === leader.unknowns && item.loves === leader.loves) : [];
  const canChoose = !pick && ties.length > 1;
  const context = JSON.stringify([state.tonight.day, state.watching]);
  const [choice, setChoice] = useState<{ id: string; context: string }>();
  const chosen = choice?.context === context && ties.find(item => item.show.id === choice.id);
  if (choice && !chosen) setChoice(undefined);
  const suggestion = chosen || leader;
  const heading = useRef<HTMLHeadingElement>(null);

  function select(option: Show) {
    setChoice({ id: option.id, context });
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
  }

  const show = pick ?? suggestion?.show;
  const watching = state.viewers.filter(viewer => state.watching.includes(viewer.id));
  const seriesId = show && (state.services.length > 0 || pick) ? watchSeriesId(show) : undefined;

  return <>
    <h1>Tonight</h1>
    {show ? <article className="hero">
      <Gallery key={show.id} show={show} />
      <h2 ref={heading} tabIndex={canChoose ? -1 : undefined} aria-label={canChoose ? titleWithYear(show) : undefined}>{show.title}</h2>
      {/* Keep the watch result and its expiry timer on the same decision card. */}
      <TonightDecision key={show.id + ':' + (seriesId ?? '')} day={state.tonight.day} show={show} seriesId={seriesId}
        summary={pick ? 'You picked this for tonight.' : fitMessage(state, suggestion)}
        confirmed={!!pick} selected={state.services} onPick={onPick} onPass={onPass} onReopen={onReopen} />
    </article> : lastPass
      ? <div className="empty">
        <h2>You’ve passed on every title today</h2>
        <p>Choose Undo to bring back the last one, or try again tomorrow.</p>
        <Button className="primary" onClick={onBrowse}>Add another show</Button>
      </div>
      : <div className="empty">
        <h2>What should we watch?</h2>
        <p>Add a few familiar shows and we’ll help you pick one.</p>
        <Button className="primary" onClick={onBrowse}>Add our shows</Button>
      </div>}
    {!pick && lastPass && <div className="callout">
      <Icon name="check-white" /><strong>Passed on {lastPass.title}</strong>
      <button className="text-button" type="button" onClick={() => onUndo(lastPass)}>Undo</button>
    </div>}
    {canChoose && <Alternatives key={context + suggestion.show.id}
      shows={ties.filter(item => item !== suggestion).map(item => item.show)} onSelect={select} />}
    <details className="watching">
      <summary>Watching: {watching.map(viewer => viewer.name).join(', ')}</summary>
      <fieldset className="choices">
        <legend className="sr-only">Who’s watching tonight?</legend>
        {state.viewers.map(viewer => <CheckChoice key={viewer.id}
          checked={state.watching.includes(viewer.id)}
          disabled={watching.length === 1 && watching[0].id === viewer.id}
          onChange={event => onWatching(viewer.id, event.currentTarget.checked)}>
          {viewer.name}
        </CheckChoice>)}
      </fieldset>
    </details>
  </>;
}
