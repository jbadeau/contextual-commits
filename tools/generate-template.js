#!/usr/bin/env node
const fs = require('fs');
const crypto = require('crypto');

function usage() {
  console.log('Usage: node tools/generate-template.js <FULL_SHA> [outdir=.cc]');
  process.exit(1);
}

const sha = process.argv[2];
if (!sha || !/^[0-9a-f]{40}$/.test(sha)) usage();

const outdir = process.argv[3] || '.cc';
if (!fs.existsSync(outdir)) fs.mkdirSync(outdir, {recursive:true});

const short = sha.slice(0,7);
const data = {
  "schema": "https://contextual-commits.dev/schema/v0.1",
  "commit": {"sha": sha, "short": short},
  "intent": {"summary": "", "details": ""},
  "actors": {"authors": []},
  "constraints": [],
  "tradeoffs": [],
  "impacts": {},
  "validation": {},
  "timestamp": new Date().toISOString()
};

const path = `${outdir}/${short}--context.json`;
fs.writeFileSync(path, JSON.stringify(data, null, 2));
console.log(`Wrote ${path}`);
