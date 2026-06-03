#!/usr/bin/env bash
# PostToolUse hook: type-check after Claude edits a TypeScript file.
#
# The project uses a solution-style root tsconfig (files: [] + references), so a
# plain `tsc --noEmit` checks nothing — build mode (`tsc --build`) is required.
# Build mode also writes .tsbuildinfo, so repeat runs are incremental and fast.
#
# The project has pre-existing type errors, so we only block on errors in the
# file that was just edited: we run the whole-project check, then filter the
# output to lines for this file. Errors elsewhere are left for their own edits.
input=$(cat)

# Extract the edited file as a project-relative, forward-slash path so it matches
# tsc's output format (e.g. "src/renderer/src/App.tsx"). cwd == project root.
rel=$(printf '%s' "$input" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{const j=JSON.parse(d);const fp=(j.tool_input&&j.tool_input.file_path)||"";if(!fp)return;const p=require("path");process.stdout.write(p.relative(process.cwd(),fp).split(p.sep).join("/"));}catch{}})')

case "$rel" in
  *.ts|*.tsx) ;;
  *) exit 0 ;;   # not a TypeScript file — nothing to do
esac

out=$(npx tsc --build --noEmit 2>&1)
errs=$(printf '%s\n' "$out" | grep -F "$rel(")

if [ -n "$errs" ]; then
  printf 'tsc found type errors in %s:\n%s\n' "$rel" "$errs" >&2
  exit 2
fi
exit 0
