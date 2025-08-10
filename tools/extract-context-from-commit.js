#!/usr/bin/env node
// Extract embedded contextual commit JSON block from the latest commit message.
// Writes JSON to the path given as argv[2] or stdout if omitted.
const fs = require('fs');

function die(msg) { console.error(msg); process.exit(1); }

const execSync = require('child_process').execSync;
let msg = '';
try {
  msg = execSync('git log -1 --pretty=%B', {encoding: 'utf8'});
} catch (e) {
  die('Failed to read git commit message: ' + e.message);
}

const beginIdx = msg.indexOf('-----BEGIN CONTEXTUAL COMMIT');
const endIdx = msg.indexOf('-----END CONTEXTUAL COMMIT-----');
if (beginIdx === -1 || endIdx === -1) die('No contextual commit block found.');

const blockStart = msg.indexOf('\n', beginIdx) + 1;
const block = msg.slice(blockStart, endIdx).trim() + '\n';

let obj;
try {
  obj = JSON.parse(block);
} catch (e) {
  die('Embedded block is not valid JSON: ' + e.message);
}

const out = process.argv[2];
if (out) {
  fs.writeFileSync(out, JSON.stringify(obj, null, 2));
  console.log('Wrote ' + out);
} else {
  process.stdout.write(JSON.stringify(obj, null, 2));
}
