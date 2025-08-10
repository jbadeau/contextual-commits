#!/usr/bin/env bash
# Copy repo hooks into .git/hooks and make them executable.
set -euo pipefail
if [ ! -d ".git" ]; then
  echo "Run this from the root of your git repo after 'git init' or cloning."
  exit 1
fi
mkdir -p .git/hooks
for f in hooks/*; do
  dest=".git/hooks/$(basename "$f")"
  cp "$f" "$dest"
  chmod +x "$dest"
  echo "Installed $dest"
done
echo "Done."
