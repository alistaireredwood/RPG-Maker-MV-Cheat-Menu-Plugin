package main

import (
	"bufio"
	"os"
	"path/filepath"

	"github.com/manifoldco/promptui"
)

func promptEngine(found []RPGMakerEngineType) (RPGMakerEngineType, error) {
	names := make([]string, len(found))
	for i, engineType := range found {
		names[i] = engineType.Name
	}
	prompt := promptui.Select{
		Label: "This game has files of more than one RPG Maker engine, select the right one",
		Items: names,
	}
	index, _, err := prompt.Run()
	if err != nil {
		return RPGMakerEngineType{}, err
	}
	return found[index], nil
}

func main() {
	ok := false
	// not the working directory: a terminal may start the patcher from anywhere
	exePath, err := os.Executable()
	if err != nil {
		_, _ = RedUnderline.Printf("unable to find the folder of the patcher: %v\n", err)
	} else {
		ok = Install(filepath.Dir(exePath), promptEngine)
	}

	if ok {
		_, _ = Green.Printf("\nDone, you can delete the folder with the patcher now. Press \"Enter\" to exit...\n")
	} else {
		_, _ = Red.Printf("\nNot installed, see the messages above. Press \"Enter\" to exit...\n")
	}
	_, _ = bufio.NewReader(os.Stdin).ReadString('\n')
	if !ok {
		os.Exit(1)
	}
}
