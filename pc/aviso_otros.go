//go:build !windows

package main

import "log"

func avisar(t string) { log.Print(t) }
