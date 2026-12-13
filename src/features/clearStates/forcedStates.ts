import { patchMethod } from '@src/core/engine/patch.ts';

export type SavedForcedStates = Record<string, number[]>;

// Keyed by actor object, so a record never reaches an actor of another save.
const forced = new Map<Game_BattlerBase, Set<number>>();

// Without this, every refresh() (HP or equipment change) erases the state.
export function installForcedStates(): void {
  patchMethod(
    Game_BattlerBase.prototype,
    'stateResistSet',
    (original) =>
      function (this: Game_BattlerBase) {
        const resisted = original.call(this);
        const ids = forced.get(this);
        if (!ids) return resisted;
        // once the state is gone, the actor has to resist it again
        ids.forEach((id) => {
          if (!this.isStateAffected(id)) ids.delete(id);
        });
        return resisted.filter((id) => !ids.has(id));
      },
  );
}

function markForced(actor: Game_Actor, id: number): void {
  const ids = forced.get(actor) ?? new Set<number>();
  forced.set(actor, ids.add(id));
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

export function clearForcedStates(): void {
  forced.clear();
}

export function snapshotForcedStates(): SavedForcedStates {
  const saved: SavedForcedStates = {};
  forced.forEach((ids, battler) => {
    const active = [...ids].filter((id) => battler.isStateAffected(id));
    if (active.length > 0) {
      saved[(battler as Game_Actor).actorId()] = active;
    }
  });
  return saved;
}

export function restoreForcedStates(saved: unknown): void {
  forced.clear();
  if (typeof saved !== 'object' || saved === null) return;
  for (const [actorId, ids] of Object.entries(saved)) {
    const actor = $gameActors.actor(Number(actorId));
    if (!actor || !Array.isArray(ids)) continue;
    ids
      .filter((id) => actor.isStateAffected(id))
      .forEach((id) => markForced(actor, id));
  }
}
