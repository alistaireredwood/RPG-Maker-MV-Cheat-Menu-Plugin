RPG Maker MV Cheat Menu Plugin
==============================

I've created a plugin for RPG Maker MV that allows users to access a Cheat Menu in game. The controls are all input via the number keys \[0\]\-\[9\] (not the NUMPAD) (other keys may be used as well now) or the mouse.

Open the Menu by pressing the \[1\] Key.
Move menu to different positions with \` (key with tilde ~)
Scroll between cheats with \[2\] and \[3\] Keys.
Any \[#\] indicates a number key to press to cause an action, if you don't want to click.
Pop the menu out into a separate always-on-top window (and back) with F7, so it doesn't cover the game.

The menu can also be interacted with by clicking (everything except opening the menu can be done with the mouse).
Clicking is done with left click and clickable elements will be highlighted red on hover over.
The main menu shows all cheats as a grid of buttons; "Back to Main Menu" returns to it from any cheat.

Available Cheats Are
--------------------

* God Mode for any Actor (HP, MP and TP stay full, skills cost nothing)
* Party HP / MP / TP: set to 0, to 1, to half or to full, for alive members or everyone
* Enemy HP: set to 0, to 1, to half or to full, for alive enemies or all of them (ends the battle when all enemies are dead)
* Toggle No Clip
* Edit Exp
* Edit Stats
* Edit Gold
* Edit Items, Weapons, Armor (with search by name)
  * Amounts can be picked from presets or typed in; Gold, Stats, Variables and item counts can also be set to an exact value by typing it and pressing Enter
* Change player movement speed, optionally locking it so the game can't change it
* Game Speed: slow down (x0.25, x0.5) or speed up the whole game (map, events, battles, messages) up to x10. The picked speed takes effect on Apply; Reset goes back to x1
* Unlock Controls: force mouse / touch movement and Ctrl message skipping in games that disable them
* Clear Status/States Effects
* Edit Variables/Switches (with search by name), with names from a dictionary file (see below)
* Favourites in Variables and States: mark an entry with the star to keep it in a short list at the bottom of the menu
* Save/Recall Location and Teleport (with search by map name)
  * Be careful not to skip game events
  * If you teleport off the map lower X,Y and teleport again to fix it.
* Save Game: save to any slot at any time, even where the game disables saving (not available during battle)
* Evaluate: run your own JavaScript in the game (Ctrl+Enter), the script is kept between sessions
* Open javascript console/developer tools with F8
  * With this you can edit game Variables and Switches (at your own risk) in the $gameVariables and $gameSwitches, as well as other advanced stuff
* Open Switch/Variable Debug Menu from playtest Mode with F9
  * Better/easier method for editing the Switches and Variables than using the console, slower if you want to edit variables by large amounts

Install
-------

* Unpack Game if needed (if you have a single large Game.exe with no /www folder, etc.).
  * I used to use EnigmaVBUnpacker tool by [Kao](https://lifeinhex.com/) (most new games do not require this anymore)
* Copy the whole Cheat_Menu folder into the folder with Game.exe
* Install it into the game, in one of two ways
  * Run patcher.exe inside the Cheat_Menu folder. It detects MV or MZ, copies the files from Cheat_Menu/plugins into the game's plugins folder and adds them to plugins.js. The plugins.js from before the first patch is kept as plugins.js.bak. An existing plugins.js.bak is never replaced, so delete or rename it before patching again after a game update
  * Or by hand
      * Copy the files from Cheat_Menu/plugins into www/js/plugins (js/plugins for MZ)
      * Backup your www/js/plugins.js file (js/plugins.js for MZ)
      * Add the following to your plugins.js file, ensure you follow proper JavaScript formating for the $plugins array and include a , at end of the line before where you add this (recommended to add the bottom of plugins.js file)
        * {"name":"Cheat_Menu","status":true,"description":"","parameters":{}}
* Delete the Cheat_Menu folder with patcher.exe, the game doesn't need it
* To update, repeat the steps with the new version: the patcher replaces the files

If the www/js/plugins.js is read only, remove that in the properties or the patch with fail.

Some games might have have altered the plugin loading mechanism (for example using a single composite plugin to save space). In this case you should open the GameFolder/www/js/main.js and insert the code as shown below in order to get any extra plugins to load.

```javascript
//=============================================================================
// main.js
//=============================================================================

PluginManager.setup($plugins);

// Insert the code below, change plugin name if loading something besides Cheat_Menu
PluginManager._path= 'js/plugins/';
PluginManager.loadScript('Cheat_Menu.js');
// End Insert

window.onload = function() {
    SceneManager.run(Scene_Boot);
};

```

Game-specific extensions
------------------------

A game can get its own cheats (a custom currency, story variables as toggles, …) from a separate script, without rebuilding Cheat Menu.

* Put the extension (`Cheat_Menu.<name>.js`) into `Cheat_Menu/plugins/`, next to `Cheat_Menu.js`, and run patcher.exe. It installs every file in that folder, but no subfolders
* Installing by hand works the same way as for Cheat_Menu, with `"name":"Cheat_Menu.<name>"`. The order in plugins.js doesn't matter
* Removing the file and its plugins.js entry removes the extension. Its saved state stays in the save files and comes back if the extension is added again
* Load extensions only through plugins.js: one registered after the game has started (e.g. pasted into the console) is ignored

Writing one: see `examples/extension-template/` (TypeScript + Vite) and the typings that `pnpm build:types` writes to `release/types/`. Working in this repo, put it in `extensions/<name>/` and build with `pnpm build:game <name>` (see `extensions/README.md`). An extension pushes `{ name, apiVersion: 1, setup(api) { return [features] }, names }` onto `window.CheatMenuExtensions`. Both `setup` and `names` are optional, but at least one must be there:

* `setup` returns the extension's cheats. Feature and menu ids must start with `ext.`
* `names` labels variables and switches in the same format as the [names dictionary](#variable-and-switch-names-dictionary) (an extension may consist of names only). A dictionary file overrides them

Background and design decisions: [`docs/game-specific-extensions.md`](docs/game-specific-extensions.md).

Variable and switch names dictionary
------------------------------------

Many games leave variables and switches unnamed, or name them in a language you don't read. A dictionary fills in and translates those names in the Variables and Switches menus. It changes only the labels shown in the menu, never the game's data.

* Put `Cheat_Menu.dictionary.json` next to the plugin: `www/js/plugins/` (or `js/plugins/` for MZ). No plugins.js entry is needed. The patcher also installs it from `Cheat_Menu/plugins/`, replacing the one in the game
* Or import a dictionary file in the Dictionary menu (Import file…), without touching the game folder. It is kept for this game, replaces an earlier import and wins over `Cheat_Menu.dictionary.json`
* Copy all names (Dictionary menu) puts every name the Variables and Switches menus show, your own variable names included, on the clipboard as a dictionary to share or keep
* A variable you renamed in the Variables menu keeps your name

```json
{
  "format": 1,
  "variables": {
    "byId": { "12": "Story progress" },
    "byName": { "所持金上限": "Gold limit" }
  },
  "switches": {
    "byName": { "ボス撃破": "Boss defeated" }
  }
}
```

* `byId` names an id directly and wins over `byName`
* `byName` replaces a name the game already has (as written in `data/System.json`), e.g. a translation
* Both sections and both lists are optional. Invalid entries are skipped with a warning in the console (F8)

Uninstall
---------

* Delete www/js/plugins/Cheat_Menu.js and www/js/plugins/Cheat_Menu.css
* Remove plugin entry from www/js/plugins.js
  * Be sure to remove the comma from new last entry if this plugin was last in the list
  * Ideally you can just restore you backup of plugins.js, unless the game was updated since the backup was made
* Delete the Cheat_Menu folder next to Game.exe if you haven't already
