#!/usr/bin/env node
const crypto = require('crypto');

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => input += chunk);
process.stdin.on('end', () => {
  const h = crypto.createHash('sha1').update(input).digest('hex');
  console.log('sha1:' + h);
});
if (process.stdin.isTTY) {
  console.error('Usage: cat snippet.txt | node tools/snippet-hash.js');
}
