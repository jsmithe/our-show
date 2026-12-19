import { useState } from 'react';
import { preferences, shelfShows, watchStates, type Household, type Preference, type Progress } from '../lib/household';
import { Artwork, Button, Icon, ShowMeta } from './shared';

type ShelfProps = {
  state: Household;
  onLink: (id: string, input: string) => string;
  onBrowse: () => void;
  onRemove: (id: string) => void;
  onPreference: (show: string, viewer: number, value: Preference) => void;
  onProgress: (show: string, viewer: number, value: Progress) => void;
};

function ChannelLink({ id, url, onLink }: { id: string; url?: string; onLink: ShelfProps['onLink'] }) {
  const [message, setMessage] = useState('');
  return <form className="fields" onSubmit={event => {
    event.preventDefault();
    setMessage(onLink(id, String(new FormData(event.currentTarget).get('link'))));
  }}>
    <label className="field">YouTube link or @handle
      <input name="link" defaultValue={url} required maxLength={512} autoCapitalize="none"
        spellCheck={false} onChange={() => setMessage('')} />
    </label>
    <Button type="submit">Save channel link</Button>
    <p role="status" className="small">{message}</p>
  </form>;
}

export default function Shelf({ state, onLink, onBrowse, onRemove, onPreference, onProgress }: ShelfProps) {
  const shows = shelfShows(state);
  return <>
    <h1>Our shelf</h1>
    <p className="intro">Keep the shows you know. Open a title to set everyone’s preferences.</p>
    <Button className="primary wide" onClick={onBrowse}><Icon name="plus" />Add our shows</Button>
    {shows.length ? <div className="shelf-list">{shows.map(show => {
      const entry = state.shelf[show.id];
      return <details className="shelf-title" key={show.id}>
        <summary><span className="preview">
          {show.artwork?.length ? <Artwork show={show} className="shelf-thumb" /> : null}
          <span>{show.title}{show.kind === 'channel' && <small className="small"> · YouTube channel</small>}</span>
        </span></summary>
        {show.kind === 'channel' && <ChannelLink id={show.id} url={show.channelUrl} onLink={onLink} />}
        {show.kind !== 'channel' && <p className="small"><ShowMeta show={show} /></p>}
        <div className="fields">{state.viewers.map(viewer =>
          <fieldset className="viewer-preferences" key={viewer.id}>
            <legend>{viewer.name}</legend>
            <label className="field">Preference
              <select value={entry.preferences[viewer.id] ?? 'unknown'}
                onChange={event => onPreference(show.id, viewer.id, event.currentTarget.value as Preference)}>
                {Object.entries(preferences).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className="field">Watch progress
              <select value={entry.progress[viewer.id] ?? 'unknown'}
                onChange={event => onProgress(show.id, viewer.id, event.currentTarget.value as Progress)}>
                {Object.entries(watchStates).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </fieldset>
        )}</div>
        <button type="button" className="text-button" onClick={() => onRemove(show.id)}>Remove from shelf</button>
      </details>;
    })}</div> : <div className="empty">
      <h2>Your shelf is empty</h2><p>Add a few familiar titles for your next family pick.</p>
    </div>}
  </>;
}
