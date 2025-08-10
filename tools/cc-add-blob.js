#!/usr/bin/env node
// cc-add-blob: attach a file as a blob to a contextual commit record.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function usage() {
  console.error('Usage: node tools/cc-add-blob.js <record.json> <role> <mediaType> <filePath>');
  process.exit(1);
}

const [,, recordPath, role, mediaType, filePath] = process.argv;
if (!recordPath || !role || !mediaType || !filePath) usage();

if (!fs.existsSync(recordPath)) {
  console.error('Record not found: ' + recordPath);
  process.exit(1);
}
if (!fs.existsSync(filePath)) {
  console.error('File not found: ' + filePath);
  process.exit(1);
}

const data = fs.readFileSync(filePath);
const size = data.length;
const hash = crypto.createHash('sha256').update(data).digest('hex');
const blobsDir = path.join(path.dirname(recordPath), '..', 'blobs');
if (!fs.existsSync(blobsDir)) fs.mkdirSync(blobsDir, {recursive: true});
const ext = path.extname(filePath) || '';
const blobName = `sha256-${hash}${ext}`;
const dest = path.join(blobsDir, blobName);
fs.writeFileSync(dest, data);

const rec = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
if (!rec.blobs) rec.blobs = [];
rec.blobs.push({
  role,
  mediaType,
  uri: `file://.cc/blobs/${blobName}`,
  size,
  digest: `sha256:${hash}`
});
fs.writeFileSync(recordPath, JSON.stringify(rec, null, 2));
console.log(`Attached ${filePath} -> .cc/blobs/${blobName}`);
