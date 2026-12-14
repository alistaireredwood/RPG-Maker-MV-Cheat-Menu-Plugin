package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const (
	installDirName = "Cheat_Menu"
	pluginsDirName = "plugins"
	scriptSuffix   = ".js"
)

func Install(installDir string, selectEngine func([]RPGMakerEngineType) (RPGMakerEngineType, error)) bool {
	sourceDir := filepath.Join(installDir, pluginsDirName)
	files, err := listFiles(sourceDir)
	if err != nil {
		_, _ = RedUnderline.Printf("unable to read \"%s\"\n", sourceDir)
		printPlacementHint()
		return false
	}
	pluginNames := scriptNames(files)
	if len(pluginNames) == 0 {
		_, _ = RedUnderline.Printf("no plugins in \"%s\"\n", sourceDir)
		return false
	}

	gameDir := filepath.Dir(installDir)
	engines := DetectEngines(gameDir)
	if len(engines) == 0 {
		_, _ = RedUnderline.Printf("no RPG Maker MV / MZ game in \"%s\"\n", gameDir)
		printPlacementHint()
		return false
	}
	engine := engines[0]
	if len(engines) > 1 {
		if engine, err = selectEngine(engines); err != nil {
			_, _ = Yellow.Printf("cancelled, nothing was changed\n")
			return false
		}
	}
	_, _ = Cyan.Printf("RPG Maker %s game in \"%s\"\n", engine.Name, gameDir)

	pluginsJs := filepath.Join(gameDir, engine.PluginsJsRel)
	targetDir := filepath.Join(filepath.Dir(pluginsJs), pluginsDirName)
	// run from the game's own js folder, it would enable every unused plugin
	if isSameDir(sourceDir, targetDir) {
		_, _ = RedUnderline.Printf("\"%s\" is the plugins folder of the game itself\n", sourceDir)
		printPlacementHint()
		return false
	}
	// files first: a plugins.js entry without its script stops the game at start
	if err := copyFiles(sourceDir, targetDir, files); err != nil {
		_, _ = RedUnderline.Printf("%v\n", err)
		return false
	}

	_, err = os.Stat(pluginsJs + backupSuffix)
	hadBackup := err == nil
	ok, changed := true, false
	for _, name := range pluginNames {
		switch InjectPatchPlugin(pluginsJs, name) {
		case PatchFailed:
			ok = false
		case Patched:
			changed = true
		}
	}
	// after a game update the old backup no longer matches the game
	if hadBackup && changed {
		_, _ = Yellow.Printf("\"%s\" already existed and was kept, it may come from an older version of the game\n", pluginsJs+backupSuffix)
	}
	return ok
}

func printPlacementHint() {
	_, _ = Yellow.Printf("Put the whole \"%s\" folder next to the game's Game.exe and run the patcher inside it.\n", installDirName)
}

func isSameDir(a string, b string) bool {
	infoA, errA := os.Stat(a)
	infoB, errB := os.Stat(b)
	return errA == nil && errB == nil && os.SameFile(infoA, infoB)
}

func listFiles(dir string) ([]string, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	var files []string
	for _, entry := range entries {
		if entry.IsDir() {
			_, _ = Yellow.Printf("skipping the folder \"%s\", only files are installed\n", filepath.Join(dir, entry.Name()))
			continue
		}
		files = append(files, entry.Name())
	}
	return files, nil
}

func scriptNames(files []string) []string {
	var names []string
	for _, file := range files {
		if name := strings.TrimSuffix(file, scriptSuffix); name != file && name != "" {
			names = append(names, name)
		}
	}
	return names
}

func copyFiles(sourceDir string, targetDir string, files []string) error {
	if err := os.MkdirAll(targetDir, 0o777); err != nil {
		return fmt.Errorf("failed to create \"%s\": %w", targetDir, err)
	}
	for _, file := range files {
		content, err := os.ReadFile(filepath.Join(sourceDir, file))
		if err != nil {
			return fmt.Errorf("failed to read \"%s\": %w", file, err)
		}
		if err := os.WriteFile(filepath.Join(targetDir, file), content, 0o666); err != nil {
			return fmt.Errorf("failed to copy \"%s\": %w", file, err)
		}
		_, _ = Cyan.Printf("\"%s\" copied to \"%s\"\n", file, targetDir)
	}
	return nil
}
