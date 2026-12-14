package main

import (
	"bytes"
	"errors"
	"os"
	"path"
	"strings"
	"testing"

	"github.com/fatih/color"
)

func noPrompt(t *testing.T) func([]RPGMakerEngineType) (RPGMakerEngineType, error) {
	return func([]RPGMakerEngineType) (RPGMakerEngineType, error) {
		t.Fatal("the engine must not be asked for")
		return RPGMakerEngineType{}, nil
	}
}

func writeInstallFolder(t *testing.T, gameDir string) string {
	t.Helper()
	writeGameFile(t, gameDir, "Cheat_Menu/plugins/Cheat_Menu.js", "plugin v2")
	writeGameFile(t, gameDir, "Cheat_Menu/plugins/Cheat_Menu.css", "css")
	writeGameFile(t, gameDir, "Cheat_Menu/plugins/Cheat_Menu.someGame.js", "ext")
	writeGameFile(t, gameDir, "Cheat_Menu/plugins/Cheat_Menu.dictionary.json", "dict v2")
	return path.Join(gameDir, "Cheat_Menu")
}

func readFile(t *testing.T, dir string, rel string) string {
	t.Helper()
	content, err := os.ReadFile(path.Join(dir, rel))
	if err != nil {
		t.Fatal(err)
	}
	return string(content)
}

func exists(dir string, rel string) bool {
	_, err := os.Stat(path.Join(dir, rel))
	return err == nil
}

func TestInstallCopiesFilesAndRegistersScripts(t *testing.T) {
	for engine, jsDir := range map[string]string{"MV": "www/js", "MZ": "js"} {
		t.Run(engine, func(t *testing.T) {
			game := t.TempDir()
			writeGameFile(t, game, jsDir+"/plugins.js", populatedPluginsJs)
			installDir := writeInstallFolder(t, game)

			if !Install(installDir, noPrompt(t)) {
				t.Fatal("expected success")
			}

			for file, want := range map[string]string{
				"Cheat_Menu.js":              "plugin v2",
				"Cheat_Menu.css":             "css",
				"Cheat_Menu.someGame.js":     "ext",
				"Cheat_Menu.dictionary.json": "dict v2",
			} {
				if got := readFile(t, game, jsDir+"/plugins/"+file); got != want {
					t.Errorf("%s: got %q, want %q", file, got, want)
				}
			}
			pluginsJs := readFile(t, game, jsDir+"/plugins.js")
			for _, name := range []string{"SomePlugin", "Cheat_Menu", "Cheat_Menu.someGame"} {
				if strings.Count(pluginsJs, `"name":"`+name+`"`) != 1 {
					t.Errorf("expected one entry of %s: %s", name, pluginsJs)
				}
			}
			if strings.Count(pluginsJs, `"name"`) != 3 {
				t.Errorf("unexpected entries: %s", pluginsJs)
			}
			if readFile(t, game, jsDir+"/plugins.js.bak") != populatedPluginsJs {
				t.Error("the backup must hold the original plugins.js")
			}
			if engine == "MZ" && exists(game, "www") {
				t.Error("an MZ game must not get a www folder")
			}
		})
	}
}

func TestReinstallRefreshesFilesAndKeepsPluginsJs(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := writeInstallFolder(t, game)
	Install(installDir, noPrompt(t))
	patched := readFile(t, game, "js/plugins.js")
	writeGameFile(t, game, "js/plugins/Cheat_Menu.js", "plugin v1")
	writeGameFile(t, game, "js/plugins/Cheat_Menu.dictionary.json", "dict v1")

	if !Install(installDir, noPrompt(t)) {
		t.Fatal("expected success")
	}

	if got := readFile(t, game, "js/plugins/Cheat_Menu.js"); got != "plugin v2" {
		t.Errorf("plugin not refreshed: %q", got)
	}
	if got := readFile(t, game, "js/plugins/Cheat_Menu.dictionary.json"); got != "dict v2" {
		t.Errorf("dictionary not refreshed: %q", got)
	}
	if readFile(t, game, "js/plugins.js") != patched {
		t.Error("plugins.js must not change on a reinstall")
	}
}

func TestInstallWithoutDictionaryKeepsTheOneInTheGame(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	writeGameFile(t, game, "js/plugins/Cheat_Menu.dictionary.json", "mine")
	writeGameFile(t, game, "Cheat_Menu/plugins/Cheat_Menu.js", "plugin")

	if !Install(path.Join(game, "Cheat_Menu"), noPrompt(t)) {
		t.Fatal("expected success")
	}
	if got := readFile(t, game, "js/plugins/Cheat_Menu.dictionary.json"); got != "mine" {
		t.Errorf("dictionary was touched: %q", got)
	}
}

func TestInstallAsksWhenBothEnginesMatch(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "www/js/plugins.js", populatedPluginsJs)
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := writeInstallFolder(t, game)

	if !Install(installDir, func(found []RPGMakerEngineType) (RPGMakerEngineType, error) {
		return found[1], nil
	}) {
		t.Fatal("expected success")
	}
	if !exists(game, "js/plugins/Cheat_Menu.js") || exists(game, "www/js/plugins") {
		t.Error("expected an install into the selected engine only")
	}
}

func TestCancelledPromptChangesNothing(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "www/js/plugins.js", populatedPluginsJs)
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := writeInstallFolder(t, game)

	if Install(installDir, func([]RPGMakerEngineType) (RPGMakerEngineType, error) {
		return RPGMakerEngineType{}, errors.New("^C")
	}) {
		t.Fatal("expected a failure")
	}
	for _, jsDir := range []string{"www/js", "js"} {
		if readFile(t, game, jsDir+"/plugins.js") != populatedPluginsJs || exists(game, jsDir+"/plugins") {
			t.Errorf("%s was changed", jsDir)
		}
	}
}

func installWithOutput(t *testing.T, installDir string) (bool, string) {
	t.Helper()
	var output bytes.Buffer
	original := color.Output
	color.Output = &output
	defer func() { color.Output = original }()
	ok := Install(installDir, noPrompt(t))
	return ok, output.String()
}

func TestKeptBackupIsReportedOnlyWhenItIsOlderThanTheRun(t *testing.T) {
	const message = "already existed and was kept"
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := writeInstallFolder(t, game)

	if ok, output := installWithOutput(t, installDir); !ok || strings.Contains(output, message) {
		t.Errorf("first install: ok %v, %s", ok, output)
	}
	if ok, output := installWithOutput(t, installDir); !ok || strings.Contains(output, message) {
		t.Errorf("nothing was patched: ok %v, %s", ok, output)
	}

	// a game update ships its own plugins.js
	writeGameFile(t, game, "js/plugins.js", "var $plugins = [];\n")
	if ok, output := installWithOutput(t, installDir); !ok || !strings.Contains(output, message) {
		t.Errorf("after a game update: ok %v, %s", ok, output)
	}
	if readFile(t, game, "js/plugins.js.bak") != populatedPluginsJs {
		t.Error("the first backup must be kept")
	}
}

func TestSkippedSubfolderIsReported(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := writeInstallFolder(t, game)
	writeGameFile(t, installDir, "plugins/assets/a.png", "")

	ok, output := installWithOutput(t, installDir)
	if !ok || !strings.Contains(output, "skipping the folder") {
		t.Errorf("ok %v, %s", ok, output)
	}
}

func TestTurnedOffPluginIsReportedAndLeftOff(t *testing.T) {
	const message = `"Cheat_Menu" is turned off`
	for status, want := range map[string]bool{"false": true, "true": false} {
		game := t.TempDir()
		pluginsJs := `var $plugins = [{"name":"Cheat_Menu","status":` + status + `}];`
		writeGameFile(t, game, "js/plugins.js", pluginsJs)
		writeGameFile(t, game, "Cheat_Menu/plugins/Cheat_Menu.js", "plugin")

		ok, output := installWithOutput(t, path.Join(game, "Cheat_Menu"))
		if !ok || strings.Contains(output, message) != want {
			t.Errorf("status %s: ok %v, %s", status, ok, output)
		}
		if readFile(t, game, "js/plugins.js") != pluginsJs {
			t.Errorf("status %s: plugins.js was changed", status)
		}
	}
}

func expectPlacementHint(t *testing.T, installDir string) {
	t.Helper()
	ok, output := installWithOutput(t, installDir)
	if ok {
		t.Error("expected a failure")
	}
	if !strings.Contains(output, `Put the whole "Cheat_Menu" folder next to`) {
		t.Errorf("no hint where the folder belongs: %s", output)
	}
}

func TestInstallOutsideAGameFails(t *testing.T) {
	expectPlacementHint(t, writeInstallFolder(t, t.TempDir()))
}

func TestFolderContentsCopiedIntoTheGameRootFails(t *testing.T) {
	game := path.Join(t.TempDir(), "someGame")
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	writeGameFile(t, game, "plugins/Cheat_Menu.js", "plugin")
	expectPlacementHint(t, game)
}

func TestPatcherWithoutItsPluginsFolderFails(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	expectPlacementHint(t, game)
}

func TestInstallFromTheGamesOwnJsFolderFails(t *testing.T) {
	for _, jsDir := range []string{"www/js", "js"} {
		game := t.TempDir()
		writeGameFile(t, game, jsDir+"/plugins.js", populatedPluginsJs)
		writeGameFile(t, game, jsDir+"/plugins/Unused.js", "unused")
		expectPlacementHint(t, path.Join(game, jsDir))
		if readFile(t, game, jsDir+"/plugins.js") != populatedPluginsJs {
			t.Errorf("%s/plugins.js was changed", jsDir)
		}
	}
}

func TestInstallWithoutScriptsFails(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	installDir := path.Join(game, "Cheat_Menu")
	if Install(installDir, noPrompt(t)) {
		t.Error("expected a failure without a plugins folder")
	}
	writeGameFile(t, game, "Cheat_Menu/plugins/Cheat_Menu.css", "css")
	if Install(installDir, noPrompt(t)) {
		t.Error("expected a failure without scripts")
	}
}

func TestFailedCopyLeavesPluginsJsAlone(t *testing.T) {
	game := t.TempDir()
	writeGameFile(t, game, "js/plugins.js", populatedPluginsJs)
	// a directory in the way makes the copy fail
	writeGameFile(t, game, "js/plugins/Cheat_Menu.js/blocker", "")

	if Install(writeInstallFolder(t, game), noPrompt(t)) {
		t.Fatal("expected a failure")
	}
	if readFile(t, game, "js/plugins.js") != populatedPluginsJs {
		t.Error("plugins.js must not list a plugin that was not copied")
	}
}
