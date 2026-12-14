import {
  CORE_DEFAULTS,
  isNewerSave,
  migrate,
  readSlice,
  writeSave,
  type MigrationContext,
} from './persistence.ts';
import {
  emit,
  getFeatures,
  restoreStates,
  snapshotStates,
} from './registry.ts';
import { store } from './store.ts';

let v1MenuOrder: readonly string[] = [];

export function configureSession(options: {
  v1MenuOrder: readonly string[];
}): void {
  v1MenuOrder = options.v1MenuOrder;
}

const migrationContext = (): MigrationContext => ({
  features: getFeatures(),
  v1MenuOrder,
});

const storedData = (): unknown =>
  typeof $gameSystem !== 'undefined' ? $gameSystem?.CheatMenu : undefined;

const loadSaved = () => migrate(storedData(), migrationContext());

/**
 * A feature's slice as the current save holds it, also before the session is
 * restored. For engine patches that must work before the menu is opened;
 * everything else reads the live state. Unvalidated.
 */
export function readSavedSlice(
  featureId: string,
): Readonly<Record<string, unknown>> | undefined {
  return loadSaved()?.[featureId] as Record<string, unknown> | undefined;
}

/**
 * Called lazily on the first menu open after a load / new game, when the
 * game objects already exist.
 */
export function restoreSession(): void {
  if (isNewerSave(storedData())) {
    console.warn(
      '[CheatMenu] this save comes from a newer Cheat Menu — its cheat settings are kept, changes made now are not saved.',
    );
  }
  const saved = loadSaved();
  const core = readSlice({ ...CORE_DEFAULTS }, saved?.core);
  store.position = core.position;
  store.currentMenuId = core.currentMenuId;

  restoreStates(saved);
  emit('onStateRestored');
  store.restored = true;
}

export function saveSession(): void {
  // never opened since the last load: live state still belongs to the previous
  // session — keep what the loaded save holds instead of overwriting it
  if (!store.restored) return;
  if (isNewerSave(storedData())) return;

  emit('onSave');
  $gameSystem.CheatMenu = writeSave(
    loadSaved(),
    { position: store.position, currentMenuId: store.currentMenuId },
    snapshotStates(),
  );
}
