#!/bin/zsh
cd "$(dirname "$0")" || exit 1
if ! python3 --version >/dev/null 2>&1; then
    echo "Pasang Python 3 untuk Mac dari https://www.python.org/downloads/macos/ lalu buka lagi."
    exit 1
fi
exec python3 ./larik.py --menu
