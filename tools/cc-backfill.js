#!/usr/bin/env node
// cc-backfill: generate minimal L1 records for a range of commits and print as patches (stdout).
const { execSync } = require('child_process');

function get(range) {
  return execSync(`git log ${range} --pretty=format:%H:::%s`).toString().trim().split('\n').filter(Boolean);
}

const range = process.argv[2] || '--since="30 days ago"';
const entries = get(range);
for (const line of entries) {
  const [sha, subject] = line.split(':::');
  const record = {
    schema: "https://contextual-commits.dev/schema/v1.0",
    conformance: "L1-minimal",
    commit: { sha },
    intent: { summary: subject || "", details: "" },
    actors: { authors: [] },
    timestamp: new Date().toISOString()
  };
  console.log(`----- ${sha} -----`);
  console.log(JSON.stringify(record, null, 2));
}
