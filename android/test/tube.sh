#!/bin/bash
# Tests the MarvelTubes clock logic on a computer. usage: tube.sh path/to/org-json.jar
set -e; D=$(cd "$(dirname "$0")" && pwd); O=$(mktemp -d); P=io/github/jhamelarostad/midfocus
javac -d "$O" -cp "$1" "$D/../app/src/main/java/$P/TubeSync.java" "$D/tube/$P/TubeTest.java"
java -cp "$O:$1" io.github.jhamelarostad.midfocus.TubeTest
