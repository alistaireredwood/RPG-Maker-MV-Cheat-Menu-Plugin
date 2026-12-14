package main

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/robertkrimen/otto/ast"
	"github.com/robertkrimen/otto/parser"
)

type RPGMakerEngineType struct {
	Name string
	// PluginsJsRel is the path to plugins.js relative to the game root;
	// its existence is what identifies the engine.
	PluginsJsRel string
}

type PatchResult int

const (
	PatchFailed PatchResult = iota
	Patched
	AlreadyPatched
)

func panicEngineType(str string) PatchResult {
	_, _ = Red.Printf("Unable to patch this Game, %s\n", str)
	return PatchFailed
}

func DetectEngines(gameDir string) []RPGMakerEngineType {
	var found []RPGMakerEngineType
	for _, engineType := range RPGMakerEngineTypes {
		if _, err := os.Stat(filepath.Join(gameDir, engineType.PluginsJsRel)); err == nil {
			found = append(found, engineType)
		}
	}
	return found
}

func InjectPatchPlugin(pluginsDotJs string, patcherName string) PatchResult {
	// a blank entry makes the game load "js/plugins/.js" and crash
	if strings.TrimSpace(patcherName) == "" {
		return panicEngineType("refusing to patch a plugin without a name")
	}
	_, err := os.Stat(pluginsDotJs)
	if err != nil {
		return panicEngineType(fmt.Sprintf("%s does NOT exist", pluginsDotJs))
	}
	pluginsDotJsContent, err := os.ReadFile(pluginsDotJs)
	if err != nil {
		return panicEngineType(fmt.Sprintf("unable to load %s", pluginsDotJs))
	}
	program, err := parser.ParseFile(nil, "", string(pluginsDotJsContent), 0)
	if err != nil {
		return panicEngineType("failed to patch programmatically, please patch this game manually...")
	}
	for _, declaration := range program.DeclarationList {
		if vd, ok := declaration.(*ast.VariableDeclaration); ok {
			for _, expression := range vd.List {
				if expression.Name == "$plugins" {
					if plugins, ok := expression.Initializer.(*ast.ArrayLiteral); ok {
						for _, value := range plugins.Value {
							if item, ok := value.(*ast.ObjectLiteral); ok {
								for _, property := range item.Value {
									if property.Key == "name" {
										if pluginName, ok := property.Value.(*ast.StringLiteral); ok {
											if pluginName.Value == patcherName {
												_, _ = Yellow.Printf("\"%s\" is already patched, skipping injection...\n", patcherName)
												if isTurnedOff(item) {
													_, _ = Yellow.Printf("\"%s\" is turned off, the game will NOT load it: change its \"status\" to true in \"%s\"\n", patcherName, pluginsDotJs)
												}
												return AlreadyPatched
											}
										}
									}
								}
							}
						}
						pluginsArrayRightBracketIndex := plugins.Idx1()
						readyForInjection := false
						var prefixBytes []byte
						var contentBytes []byte
						var suffixBytes []byte
						for i := pluginsArrayRightBracketIndex - 1; i > 0; i-- {
							currentChar := pluginsDotJsContent[i]

							// statement 1
							/// var $plugins = [];
							if currentChar == '[' {
								i++
								prefixBytes = pluginsDotJsContent[0:i]
								contentBytes = []byte("\n")
								suffixBytes = pluginsDotJsContent[i:]
								readyForInjection = true
								break
							}

							// statement 2
							/// var $plugins = [
							///     {...}
							/// ];
							if currentChar == '}' {
								i++
								prefixBytes = pluginsDotJsContent[0:i]
								contentBytes = []byte(",\n")
								suffixBytes = pluginsDotJsContent[i:]
								readyForInjection = true
								break
							}

							// statement 3
							/// var $plugins = [
							///     {...},
							/// ];
							if currentChar == ',' {
								i++
								prefixBytes = pluginsDotJsContent[0:i]
								contentBytes = []byte("\n")
								suffixBytes = pluginsDotJsContent[i:]
								readyForInjection = true
								break
							}
						}
						if readyForInjection {
							pluginObjectBytes := []byte(fmt.Sprintf("{\"name\":\"%s\",\"status\":true,\"description\":\"\",\"parameters\":{}}", patcherName))
							extraBytes := []byte("")
							if len(suffixBytes) > 0 && suffixBytes[0] != '\n' {
								extraBytes = []byte("\n")
							}
							if err = backupPluginsJs(pluginsDotJs, pluginsDotJsContent); err != nil {
								return panicEngineType(err.Error())
							}
							err = os.WriteFile(
								pluginsDotJs,
								bytes.Join(
									[][]byte{
										prefixBytes,
										contentBytes,
										pluginObjectBytes,
										extraBytes,
										suffixBytes,
									},
									[]byte(""),
								),
								0o666,
							)
							if err != nil {
								return panicEngineType(fmt.Sprintf("failed to write into %s", pluginsDotJs))
							}
							_, _ = Cyan.Printf("\"%s\" successfully patched, enjoy!\n", patcherName)
							return Patched
						} else {
							return panicEngineType("unable to find a place to patch...")
						}
					}
				}
			}
		}
	}
	return panicEngineType(fmt.Sprintf("%s is not a valid plugins.js file", pluginsDotJs))
}

func isTurnedOff(pluginEntry *ast.ObjectLiteral) bool {
	for _, property := range pluginEntry.Value {
		if status, ok := property.Value.(*ast.BooleanLiteral); ok && property.Key == "status" {
			return !status.Value
		}
	}
	return false
}

var RPGMakerEngineTypes = []RPGMakerEngineType{
	{Name: "MV", PluginsJsRel: "www/js/plugins.js"},
	{Name: "MZ", PluginsJsRel: "js/plugins.js"},
}

const backupSuffix = ".bak"

// An existing backup is kept: every later patch run would otherwise replace
// the game's original plugins.js with an already patched one.
func backupPluginsJs(pluginsDotJs string, content []byte) error {
	backupFileName := pluginsDotJs + backupSuffix
	if _, err := os.Stat(backupFileName); err == nil {
		return nil
	}
	if err := os.WriteFile(backupFileName, content, 0o666); err != nil {
		return fmt.Errorf("failed to backup %s as %s", pluginsDotJs, backupFileName)
	}
	_, _ = Cyan.Printf("backup saved to \"%s\"\n", backupFileName)
	return nil
}
