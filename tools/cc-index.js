#!/usr/bin/env node
// cc-index: build a simple NDJSON index of contextual fields for retrieval
const fs = require('fs');
const { execSync } = require('child_process');

function readCommitMsg(ref) {
  return execSync(`git log -1 --pretty=%B ${ref}`, {encoding:'utf8'});
}

function extract(msg) {
  const begin = msg.indexOf('-----BEGIN CONTEXTUAL COMMIT');
  const end = msg.indexOf('-----END CONTEXTUAL COMMIT-----');
  if (begin === -1 || end === -1) return null;
  const blockStart = msg.indexOf('\n', begin) + 1;
  const block = msg.slice(blockStart, end).trim() + '\n';
  try { return JSON.parse(block); } catch(_) { return null; }
}

const range = process.argv[2] || 'HEAD~100..HEAD';
const out = process.argv[3] || '_cc-index.ndjson';
const lines = execSync(`git rev-list ${range}`).toString().trim().split('\n');
const fd = fs.openSync(out, 'w');
for (const sha of lines) {
  const msg = readCommitMsg(sha);
  const ctx = extract(msg);
  if (!ctx) continue;
  const doc = {
    sha,
    summary: ctx.intent && ctx.intent.summary,
    details: ctx.intent && ctx.intent.details,
    constraints: ctx.constraints,
    tradeoffs: ctx.tradeoffs,
    code_refs: ctx.code_refs,
    references: ctx.references,
    policy: ctx.policy,
    timestamp: ctx.timestamp
  };
  fs.writeSync(fd, JSON.stringify(doc) + '\n');
}
fs.closeSync(fd);
console.log('Wrote ' + out);
