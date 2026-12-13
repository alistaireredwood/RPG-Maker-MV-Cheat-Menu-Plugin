import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  clearForcedStates,
  forceAddState,
  installForcedStates,
  restoreForcedStates,
  snapshotForcedStates,
} from './forcedStates.ts';

const POISON = 4;
const BLIND = 5;

// minimal battler: refresh() erases resisted states, like the engine's
class FakeActor {
  affected: number[] = [];
  resisted = [POISON, BLIND];
  actorId() {
    return 1;
  }
  stateResistSet() {
    return [...this.resisted];
  }
  isStateResist(id: number) {
    return this.stateResistSet().includes(id);
  }
  isStateAffected(id: number) {
    return this.affected.includes(id);
  }
  addNewState(id: number) {
    this.affected.push(id);
  }
  resetStateCounts() {}
  removeState(id: number) {
    this.affected = this.affected.filter((other) => other !== id);
    this.refresh();
  }
  refresh() {
    for (const id of this.stateResistSet()) {
      this.affected = this.affected.filter((other) => other !== id);
    }
  }
}

let actor: FakeActor;
const force = (id: number) => forceAddState(actor as unknown as Game_Actor, id);

beforeAll(() => {
  vi.stubGlobal('Game_BattlerBase', FakeActor);
  vi.stubGlobal('$gameActors', {
    actor: (id: number) => (id === 1 ? actor : null),
  });
  installForcedStates();
});

beforeEach(() => {
  clearForcedStates();
  actor = new FakeActor();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('forced states', () => {
  it('keeps a resisted state through later refreshes', () => {
    force(POISON);
    actor.refresh();
    expect(actor.affected).toEqual([POISON]);
    expect(actor.isStateResist(BLIND)).toBe(true);
  });

  it('gives the resistance back once the state is removed', () => {
    force(POISON);
    actor.removeState(POISON);
    expect(actor.isStateResist(POISON)).toBe(true);
    actor.addNewState(POISON);
    actor.refresh();
    expect(actor.affected).toEqual([]);
  });

  it('lets a resistance gained later cure a state that was not resisted', () => {
    actor.resisted = [];
    force(POISON);
    actor.resisted = [POISON];
    actor.refresh();
    expect(actor.affected).toEqual([]);
  });

  it('survives a save and a load', () => {
    force(POISON);
    const saved = JSON.parse(JSON.stringify(snapshotForcedStates()));
    expect(saved).toEqual({ 1: [POISON] });

    clearForcedStates();
    actor = new FakeActor();
    actor.affected = [POISON];
    restoreForcedStates(saved);
    actor.refresh();
    expect(actor.affected).toEqual([POISON]);
  });

  it('ignores malformed and outdated records', () => {
    for (const saved of [null, 'x', { 1: 'x' }, { 9: [POISON] }]) {
      expect(() => restoreForcedStates(saved)).not.toThrow();
    }
    restoreForcedStates({ 1: [POISON] });
    expect(snapshotForcedStates()).toEqual({});
  });
});
