// Minimal Node reader
const crypto = require('crypto');
function parseCommitMessage(msg) {
  const begin = msg.indexOf('-----BEGIN CONTEXTUAL COMMIT');
  const end = msg.indexOf('-----END CONTEXTUAL COMMIT-----');
  if (begin === -1 || end === -1) return null;
  const block = msg.slice(msg.indexOf('\n', begin)+1, end).trim() + '\n';
  const m = msg.match(/Context-Block-Hash:\s*(sha256:[0-9a-f]+)/i);
  if (m) {
    const h = 'sha256:' + crypto.createHash('sha256').update(block, 'utf8').digest('hex');
    if (h !== m[1]) throw new Error('Context-Block-Hash mismatch');
  }
  return JSON.parse(block);
}
module.exports = { parseCommitMessage };
