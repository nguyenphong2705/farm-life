import type { GameState } from '../state';
import { advanceOfflineWorkers, normalizeGame, saveGame } from '../state';
import { loadFarm, saveFarm } from '../supabaseClient';

// Framework-independent controller: the current app does not use React.
export function useFarmSync(state: GameState, onLoaded: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ready = false, dirty = false, writing: Promise<void> | null = null, editedBeforeLoad = false, revision = 0;
  const pendingKey = 'sunnybrook-sync-pending-v1';
  async function flush(keepalive = false) {
    clearTimeout(timer);
    saveGame(state);
    if (writing) { try { await writing; } catch { return false; } }
    if (!ready) return false;
    if (!dirty) return true;
    const snapshot = JSON.stringify(state);
    const savedRevision = revision;
    try {
      writing = saveFarm(JSON.parse(snapshot) as GameState, keepalive);
      await writing;
      if (revision === savedRevision) { dirty = false; localStorage.removeItem(pendingKey); }
      return !dirty;
    } catch { return false; }
    finally { writing = null; if (dirty && !keepalive) timer = setTimeout(() => void flush(), 10000); }
  }
  function changed() {
    dirty = true; revision++;
    if (!ready) editedBeforeLoad = true;
    saveGame(state);
    localStorage.setItem(pendingKey, '1');
    clearTimeout(timer);
    if (ready) timer = setTimeout(() => void flush(), 1800);
  }
  async function start() {
    const pending = localStorage.getItem(pendingKey) === '1';
    try {
      const remote = await loadFarm();
      if (remote && !pending && !editedBeforeLoad) {
        Object.assign(state, normalizeGame(remote.state));
        // Crop timestamps in the existing save are client timestamps. Translate them
        // from the clock used at save time, then count elapsed time on the server.
        const savedAt = Date.parse(remote.updated_at);
        if (remote.serverTime !== null && Number.isFinite(savedAt)) {
          const elapsed = Math.max(0, remote.serverTime - savedAt);
          const localSavedAt = remote.state.lastSaved;
          if(Number.isFinite(localSavedAt)) {
            const shift=(time:number)=>Date.now()+(time-localSavedAt)-elapsed;
            if(state.workshops)for(const queue of Object.values(state.workshops))if(Array.isArray(queue.jobs))for(const job of queue.jobs){if(Number.isFinite(job.startsAt))job.startsAt=shift(job.startsAt);if(Number.isFinite(job.readyAt))job.readyAt=shift(job.readyAt);}
            if(Array.isArray(state.retail))for(const listing of state.retail)if(Number.isFinite(listing.readyAt))listing.readyAt=shift(listing.readyAt);
            if(state.ordersProgress){for(const slot of state.ordersProgress.board||[])if(slot.refillAt&&Number.isFinite(slot.refillAt))slot.refillAt=shift(slot.refillAt);if(state.ordersProgress.trainDepartedAt&&Number.isFinite(state.ordersProgress.trainDepartedAt))state.ordersProgress.trainDepartedAt=shift(state.ordersProgress.trainDepartedAt);}
            if(state.helper&&Number.isFinite(state.helper.until))state.helper.until=shift(state.helper.until);
            if(state.utility&&Number.isFinite(state.utility.lastAt))state.utility.lastAt=shift(state.utility.lastAt);
          }
          if (Number.isFinite(localSavedAt)) { if(remote.state.workerContracts) for (const role of state.workers) { const until=remote.state.workerContracts[role]; if(typeof until==='number') state.workerContracts[role]=Date.now()+(until-localSavedAt)-elapsed; } for (const id of ['bakery','dairy'] as const) { const q=state.productionQueues[id]; if(q) state.productionQueues[id]=q.map(deadline=>Date.now()+(deadline-localSavedAt)-elapsed); } if(state.boatOrder) state.boatOrder.expiresAt=Date.now()+(state.boatOrder.expiresAt-localSavedAt)-elapsed; if(state.nextBoatAt) state.nextBoatAt=Date.now()+(state.nextBoatAt-localSavedAt)-elapsed; for (const plot of state.plots) {
            if (plot.plantedAt) plot.plantedAt = Date.now() - Math.max(0, localSavedAt - plot.plantedAt) - elapsed;
          }}
        }
        const elapsedOffline = remote.serverTime !== null && Number.isFinite(savedAt) ? Math.max(0, remote.serverTime - savedAt) : Math.max(0, Date.now() - remote.state.lastSaved);
        if (Number.isFinite(elapsedOffline) && advanceOfflineWorkers(state, Date.now() - elapsedOffline, Date.now())) dirty = true;
        saveGame(state);
        onLoaded();
      } else if (!remote || pending || editedBeforeLoad) dirty = true;
      ready = true;
      if (dirty) void flush();
    } catch { ready = false; setTimeout(() => void start(), 10000); }
  }
  const visibility = () => { if (document.visibilityState === 'hidden') void flush(true); };
  const unload = () => { void flush(true); };
  document.addEventListener('visibilitychange', visibility);
  window.addEventListener('beforeunload', unload);
  window.addEventListener('online', () => { if (ready) void flush(); else void start(); });
  return { start, changed, flush, isReady: () => ready };
}
