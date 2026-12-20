'use client';

import { useEffect, useRef, useState } from 'react';
import {
  addShow, changeDecision, decodeHousehold, emptyHousehold, findSavedShow, forLocalDay, loadHousehold,
  linkChannel, localDay, removeShow, removeViewer, storageKey, syncHousehold, updateViewerHistory, type Household
} from '../lib/household';
import { titleWithYear, type Show } from '../lib/tv';
import Browse from './browse';
import HouseholdSettings from './household-settings';
import { Icon } from './shared';
import Shelf from './shelf';
import Tonight from './tonight';

type Page = 'browse' | 'shelf' | 'settings' | 'tonight';
const storageUnavailable = 'This browser couldn’t save your household. Download a backup to keep your changes.';

const unreadableMessage = 'The stored household couldn’t be read. It has been left in place. Restore a household backup to continue saving.';

export default function OurShow({ familyBrowse }: { familyBrowse: boolean }) {
  const [state, setState] = useState<Household>(() => emptyHousehold());
  const [ready, setReady] = useState(false);
  const [canSave, setCanSave] = useState(true);
  const [storageMessage, setStorageMessage] = useState('');
  const [page, setPage] = useState<Page>('browse');
  const [announcement, announce] = useState('');
  const snapshot = useRef<string | null>(null);
  const synced = useRef<Household | null>(null);
  const [refresh, setRefresh] = useState(0);
  const screen = useRef<HTMLElement>(null);

  useEffect(() => {
    try {
      const { current, state, unreadable } = loadHousehold(localStorage);
      snapshot.current = current;
      setState(state);
      setPage(state.onboarding === 'done' ? 'tonight' : state.onboarding);
      if (unreadable) {
        setCanSave(false);
        setStorageMessage(unreadableMessage);
      }
    } catch {
      setStorageMessage(storageUnavailable);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const pending = canSave && state !== synced.current;
    const conflict = pending && synced.current !== null;
    const today = forLocalDay(state);
    try {
      const result = syncHousehold(localStorage, snapshot.current, pending ? today : undefined);
      snapshot.current = result.current;
      if (result.incoming === null) {
        setCanSave(false);
        setStorageMessage(unreadableMessage);
      } else if (result.incoming) {
        const next = result.incoming;
        synced.current = next;
        setState(next);
        setCanSave(true);
        if (next.onboarding !== state.onboarding) setPage(next.onboarding === 'done' ? 'tonight' : 'browse');
        setStorageMessage(conflict ? 'Another tab changed this household. Your last edit was not saved. Please try again.' : '');
        announce('Household updated in another tab.');
      } else if (pending) {
        synced.current = today;
        if (today !== state) setState(today);
        setStorageMessage('');
      }
    } catch {
      setStorageMessage(storageUnavailable);
    }
  }, [state, ready, canSave, refresh]);

  useEffect(() => {
    function checkStorage() {
      setRefresh(value => value + 1);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) checkStorage();
    }
    function refreshDay() {
      checkStorage();
      setState(current => forLocalDay(current));
    }
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, []);

  function focusScreen() {
    screen.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function open(next: Page) {
    setState(current => forLocalDay(current));
    setPage(next);
    focusScreen();
  }

  function browse() {
    open('browse');
  }

  function finish() {
    setState(current => ({ ...current, onboarding: 'done' }));
    open('tonight');
  }

  function setService(service: string, checked: boolean) {
    setState(current => ({
      ...current,
      services: checked ? [...new Set([...current.services, service])] : current.services.filter(item => item !== service)
    }));
  }

  function add(show: Show) {
    if (findSavedShow(state, show)) return;
    setState(current => addShow(current, show));
    announce(titleWithYear(show) + ' added to your shelf.');
  }

  function decide(decision: Parameters<typeof changeDecision>[1], message: string) {
    setState(current => changeDecision(current, decision));
    if (state.tonight.day === localDay()) announce(message);
    focusScreen();
  }

  async function restore(file: File): Promise<string> {
    if (file.size > 5_000_000) return 'Choose an Our Show JSON backup smaller than 5 MB.';
    const retry = 'Household changed in another tab. Please choose the backup again.';
    const beforeRead = snapshot.current;
    const restored = decodeHousehold(await file.text());
    if (snapshot.current !== beforeRead) return retry;
    if (!restored) return 'That file is not a valid Our Show household backup.';
    if (state.onboarding === 'done' || state.services.length > 0 || Object.keys(state.shelf).length > 0 || !canSave) {
      if (!window.confirm('Replace the household on this browser with this backup?')) return 'The current household was kept.';
      // Chromium can still expose the pre-dialog storage cache in the task that opened confirm.
      // Yield before the synchronous check and write so queued cross-tab updates can arrive.
      await new Promise(resolve => window.setTimeout(resolve, 0));
      if (snapshot.current !== beforeRead) return retry;
    }

    const next = forLocalDay(restored);
    try {
      const result = syncHousehold(localStorage, beforeRead, next);
      if (result.incoming !== undefined) {
        setRefresh(value => value + 1);
        return retry;
      }
      snapshot.current = result.current;
      synced.current = next;
    } catch {
      return 'This browser couldn’t save the backup. Your household was not replaced.';
    }
    setState(next);
    setCanSave(true);
    setStorageMessage('');
    setPage(restored.onboarding === 'done' ? 'tonight' : restored.onboarding);
    announce('Household backup restored.');
    focusScreen();
    return 'Household backup restored.';
  }

  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'our-show-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const showTabs = ready && state.onboarding === 'done';
  const mainTab = page === 'shelf' || page === 'tonight';
  const pageClass = mainTab ? 'compact-page main-tab' : page === 'settings' ? 'compact-page' : undefined;
  return <div className="app">
    <header className="masthead">
      <span className="brand"><Icon name="sprout" />Our Show</span>
      <button className="icon-button" type="button" aria-label="Household settings" hidden={!showTabs}
        onClick={() => open('settings')}><Icon name="settings-2" /></button>
    </header>
    <main ref={screen} className={pageClass} tabIndex={-1}>
      {storageMessage && <p className="storage-message small" role="alert">{storageMessage}</p>}
      {!ready ? <p>Loading Our Show…</p> : {
        browse: <Browse familyBrowse={familyBrowse} state={state} onAdd={add} onFinish={finish} onRestore={restore} />,
        shelf: <Shelf state={state} onBrowse={browse} onLink={(id, input) => {
          const result = linkChannel(state, id, input);
          if (typeof result === 'string') return result;
          setState(result);
          return 'Channel link saved.';
        }} onRemove={id => {
          setState(current => removeShow(current, id));
          announce('Removed from your shelf.');
          focusScreen();
        }}
          onPreference={(id, viewer, preference) =>
            setState(current => updateViewerHistory(current, id, viewer, { preference }))}
          onProgress={(id, viewer, progress) =>
            setState(current => updateViewerHistory(current, id, viewer, { progress }))} />,
        settings: <HouseholdSettings state={state} onService={setService}
          onRename={(id, name) => setState(current => ({
            ...current, viewers: current.viewers.map(viewer => viewer.id === id ? { id, name } : viewer)
          }))}
          onAdd={() => setState(current => ({
            ...current,
            viewers: [...current.viewers, { id: current.nextViewer, name: 'Viewer ' + current.nextViewer }],
            watching: [...current.watching, current.nextViewer],
            nextViewer: current.nextViewer + 1
          }))}
          onRemove={id => setState(current => removeViewer(current, id))}
          onDone={() => open('tonight')} onImport={restore} onExport={exportBackup} />,
        tonight: <Tonight state={state} onBrowse={browse}
          onPass={show => decide({ action: 'pass', id: show.id }, 'Passed on ' + show.title + '.')}
          onPick={show => decide({ action: 'confirm', id: show.id }, show.title + ' picked for tonight.')}
          onUndo={show => decide({ action: 'undo' }, 'Restored ' + show.title + '.')}
          onReopen={() => decide({ action: 'reopen' }, 'Tonight’s decision was reopened.')}
          onWatching={(id, checked) => setState(current => ({
            ...current, watching: checked ? [...current.watching, id] : current.watching.filter(viewer => viewer !== id)
          }))} />
      }[page]}
    </main>
    <nav aria-label="Main navigation" hidden={!showTabs}>
      <button type="button" aria-current={page === 'tonight' ? 'page' : undefined} onClick={() => open('tonight')}>
        <Icon name="house" />Tonight
      </button>
      <button type="button" aria-current={page === 'shelf' || page === 'browse' ? 'page' : undefined} onClick={() => open('shelf')}>
        <Icon name="library-big" />Shelf
      </button>
    </nav>
    <p className="sr-only" role="status">{announcement}</p>
  </div>;
}
