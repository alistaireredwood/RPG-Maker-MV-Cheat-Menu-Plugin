import { patchMethod } from '@src/core/engine/patch.ts';
import { readSavedSlice } from '@src/core/session.ts';

export type SavedForcedStates = Record<string, number[]>;

let forced = new Map<number, Set<number>>();
let loadedFrom: Game_System | null = null;

function parseForcedStates(saved: unknown): Map<number, Set<number>> {
  const result = new Map<number, Set<number>>();
  if (typeof saved !== 'object' || saved === null) return result;
  for (const [actorId, ids] of Object.entries(saved)) {
    if (Array.isArray(ids)) result.set(Number(actorId), new Set(ids));
  }
  return result;
}

// Not restored in onStateRestored: the engine may refresh a loaded actor, and
// so erase the state, before the menu is first opened.
function getForced(): Map<number, Set<number>> {
  if (loadedFrom !== $gameSystem) {
    loadedFrom = $gameSystem;
    forced = parseForcedStates(readSavedSlice('clearStates')?.forcedStates);
  }
  return forced;
}

// Not $gameActors.actor(): it creates a missing actor, whose setup refreshes
// it and would end up here again.
const isOriginalActor = (actor: Game_Actor): boolean =>
  ($gameActors as unknown as { _data: Game_Actor[] })._data[actor.actorId()] ===
  actor;

// Without this, every refresh() (HP or equipment change) erases the state.
export function installForcedStates(): void {
  patchMethod(
    Game_BattlerBase.prototype,
    'stateResistSet',
    (original) =>
      function (this: Game_BattlerBase) {
        const resisted = original.call(this);
        if (!this.isActor()) return resisted;
        const actor = this as Game_Actor;
        const ids = getForced().get(actor.actorId());
        if (!ids) return resisted;
        // Once the state is gone, the actor has to resist it again. The equip
        // screen previews on a copy, which must not change the real record.
        if (isOriginalActor(actor)) {
          ids.forEach((id) => {
            if (!actor.isStateAffected(id)) ids.delete(id);
          });
        }
        return resisted.filter(
          (id) => !ids.has(id) || !actor.isStateAffected(id),
        );
      },
  );
}

function markForced(actor: Game_Actor, id: number): void {
  const records = getForced();
  const ids = records.get(actor.actorId()) ?? new Set<number>();
  records.set(actor.actorId(), ids.add(id));
}

// addState() skips states the actor resists or a dead actor; a cheat
// should apply them anyway
export function forceAddState(actor: Game_Actor, id: number): void {
  // before adding: addNewState() may already refresh the actor (onRestrict)
  if (actor.isStateResist(id)) markForced(actor, id);
  if (!actor.isStateAffected(id)) actor.addNewState(id);
  actor.resetStateCounts(id);
  actor.refresh();
}

export function snapshotForcedStates(): SavedForcedStates {
  const saved: SavedForcedStates = {};
  getForced().forEach((ids, actorId) => {
    const actor = $gameActors.actor(actorId);
    const active = [...ids].filter((id) => actor?.isStateAffected(id));
    if (active.length > 0) saved[actorId] = active;
  });
  return saved;
}
