#!/usr/bin/env node
// commit-message-parser: extract and verify contextual commit block from a commit message on stdin
const fs = require('fs');
const crypto = require('crypto');

let msg = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => msg += c);
process.stdin.on('end', () => {
  const begin = msg.indexOf('-----BEGIN CONTEXTUAL COMMIT');
  const end = msg.indexOf('-----END CONTEXTUAL COMMIT-----');
  if (begin === -1 || end === -1) {
    console.error('No contextual commit block found.');
    process.exit(2);
  }
  const headerLine = msg.slice(begin, msg.indexOf('\n', begin)).trim();
  const format = headerLine.includes('YAML') || headerLine.toLowerCase().includes('yaml') ? 'yaml' : 'json';
  const blockStart = msg.indexOf('\n', begin) + 1;
  const block = msg.slice(blockStart, end).trim() + '\n';
  const hash = 'sha256:' + crypto.createHash('sha256').update(block, 'utf8').digest('hex');

  const trailerHash = (msg.match(/Context-Block-Hash:\s*(sha256:[0-9a-f]+)/i) || [,''])[1];
  if (!trailerHash) {
    console.error('Missing Context-Block-Hash trailer.');
    process.exit(3);
  }
  if (trailerHash !== hash) {
    console.error(`Context-Block-Hash mismatch. Expected ${hash} but found ${trailerHash}`);
    process.exit(4);
  }
  console.log(`OK ${format} ${hash}`);
});
if (process.stdin.isTTY) {
  console.error('Usage: git log -1 --pretty=%B | node tools/commit-message-parser.js');
}
