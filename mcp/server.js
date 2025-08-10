#!/usr/bin/env node
// Minimal MCP-like JSON-RPC 2.0 server over stdio to expose contextual-commits tools.
// This is a lightweight starter that many MCP clients can talk to via stdio.
// It wraps existing repo scripts where possible.

import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// --- JSON-RPC plumbing ---
const STDIN = process.stdin;
const STDOUT = process.stdout;

STDIN.setEncoding('utf8');
let buf = '';
STDIN.on('data', chunk => {
  buf += chunk;
  try {
    const messages = buf.split('\n').filter(l => l.trim().length);
    buf = ''; // naive framing: one JSON per line
    for (const line of messages) {
      handleMessage(JSON.parse(line));
    }
  } catch (_) {
    // wait for more data
  }
});

function send(resultOrError, id) {
  const payload = { jsonrpc: "2.0", id };
  if (resultOrError && resultOrError.error) {
    payload.error = resultOrError.error;
  } else {
    payload.result = resultOrError;
  }
  STDOUT.write(JSON.stringify(payload) + '\n');
}

function err(code, message, data) {
  return { error: { code, message, data } };
}

// --- helpers ---
function git(args) {
  const res = spawnSync('git', args, { encoding: 'utf8' });
  if (res.status !== 0) throw new Error(res.stderr || ('git failed: ' + args.join(' ')));
  return res.stdout;
}

function extractContextFromMessage(msg) {
  const begin = msg.indexOf('-----BEGIN CONTEXTUAL COMMIT');
  const end = msg.indexOf('-----END CONTEXTUAL COMMIT-----');
  if (begin === -1 || end === -1) return null;
  const blockStart = msg.indexOf('\n', begin) + 1;
  const block = msg.slice(blockStart, end).trim() + '\n';
  // verify hash if trailer present
  const m = msg.match(/Context-Block-Hash:\s*(sha256:[0-9a-f]+)/i);
  let verified = false;
  if (m) {
    const h = 'sha256:' + crypto.createHash('sha256').update(block, 'utf8').digest('hex');
    verified = (h === m[1]);
  }
  let parsed;
  try { parsed = JSON.parse(block); } catch (e) { throw new Error('Invalid JSON block: ' + e.message); }
  // collect trailers
  const trailers = {};
  const trailerLines = msg.split('\n').filter(l => l.includes(':'));
  for (const line of trailerLines) {
    const m2 = line.match(/^([A-Za-z0-9\-]+):\s*(.+)$/);
    if (m2) trailers[m2[1]] = m2[2];
  }
  return { parsed, verified, trailers, raw: block };
}

// --- tool implementations ---
async function list_commits(params) {
  const range = params.range || 'HEAD~200..HEAD';
  const args = ['log', range, '--pretty=format:%H:::%an:::%aI:::%s'];
  const out = git(args).trim();
  const commits = out ? out.split('\n').map(line => {
    const [sha, author, date, subject] = line.split(':::');
    return { sha, author, date, subject };
  }) : [];
  if (params.has_context) {
    const filtered = [];
    for (const c of commits) {
      const msg = git(['log', '-1', '--pretty=%B', c.sha]);
      filtered.push({ ...c, has_context: msg.includes('-----BEGIN CONTEXTUAL COMMIT') });
    }
    return { commits: filtered };
  }
  return { commits };
}

async function get_context(params) {
  const sha = params.sha;
  if (!sha) return err(-32602, 'sha is required');
  // ensure commit exists
  try { git(['cat-file', '-e', `${sha}^{commit}`]); } catch (_) { return err(404, 'not_found'); }
  const msg = git(['log', '-1', '--pretty=%B', sha]);
  if (!msg.includes('-----BEGIN CONTEXTUAL COMMIT')) return err(400, 'no_context');
  try {
    const info = extractContextFromMessage(msg);
    // if hash mismatch, surface error
    if (!info.verified && info.trailers['Context-Block-Hash']) return err(409, 'hash_mismatch');
    return {
      sha,
      trailers: info.trailers,
      context: info.parsed,
      hashVerified: info.verified
    };
  } catch (e) {
    return err(422, 'invalid_schema', e.message);
  }
}

function scoreDoc(doc, q) {
  const text = [
    doc.summary||'', doc.details||'',
    ...(doc.constraints||[]), ...(doc.tradeoffs||[]),
    ...((doc.code_refs||[]).map(r=>[r.symbol,r.signature,r.file].join(' ')))
  ].join(' ').toLowerCase();
  const terms = (q||'').toLowerCase().split(/\W+/).filter(Boolean);
  let s = 0; for (const t of terms) s += (text.includes(t) ? 3 : 0) + (text.split(t).length-1);
  return s;
}

async function search_context(params) {
  const q = params.query;
  const k = Math.max(1, Math.min(50, params.k || 5));
  // try reading _cc-index.ndjson, else scan recent commits
  let docs = [];
  if (fs.existsSync('_cc-index.ndjson')) {
    const lines = fs.readFileSync('_cc-index.ndjson','utf8').trim().split('\n');
    docs = lines.map(l=>{ try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } else {
    const out = git(['rev-list', 'HEAD~200..HEAD']).trim().split('\n');
    for (const sha of out) {
      const msg = git(['log','-1','--pretty=%B', sha]);
      if (!msg.includes('-----BEGIN CONTEXTUAL COMMIT')) continue;
      const info = extractContextFromMessage(msg);
      const ctx = info.parsed;
      docs.push({
        sha, summary: ctx.intent && ctx.intent.summary, details: ctx.intent && ctx.intent.details,
        constraints: ctx.constraints, tradeoffs: ctx.tradeoffs, code_refs: ctx.code_refs,
        references: ctx.references, policy: ctx.policy, timestamp: ctx.timestamp
      });
    }
  }
  const scored = docs.map(d=>({ d, s: scoreDoc(d, q) })).filter(x=>x.s>0).sort((a,b)=>b.s-a.s).slice(0,k).map(x=>({ score:x.s, **:0, ...x.d }));
  return { results: scored };
}

async function policy_pack() {
  const p = '.ccpolicy.yml';
  if (!fs.existsSync(p)) return err(404, 'not_found', '.ccpolicy.yml missing');
  return {
    pack: fs.readFileSync(p,'utf8'),
    schema: 'policy/ccpolicy.schema.json',
    format: 'yaml'
  };
}

async function get_blob(params) {
  // Stub: for security, require explicit enable via env var; in real impl, mint presigned URL.
  if (!process.env.CC_MCP_ENABLE_BLOBS) return err(403, 'forbidden', 'blob access disabled');
  const uri = params.uri;
  if (!uri) return err(-32602, 'uri is required');
  // For file:// URIs inside repo only
  if (!uri.startsWith('file://')) return err(400, 'not_supported');
  const rel = uri.replace('file://', '').replace(/^\.\//,'');
  const filePath = path.join(process.cwd(), rel);
  if (!fs.existsSync(filePath)) return err(404, 'not_found');
  const stat = fs.statSync(filePath);
  return { uri, mediaType: 'application/octet-stream', size: stat.size, digest: null, expiresAt: null };
}

async function put_context(params) {
  // Disabled by default; this server returns a prepared message so the client can commit.
  const ctx = params.context;
  if (!ctx) return err(-32602, 'context is required');
  const trailers = params.trailers || {};
  const block = JSON.stringify(ctx, null, 2) + '\n';
  const hash = 'sha256:' + crypto.createHash('sha256').update(block,'utf8').digest('hex');
  const lines = [];
  lines.push((params.subject || 'chore: contextual commit'));
  if (params.body) lines.push('\n' + params.body.trim());
  lines.push('\n-----BEGIN CONTEXTUAL COMMIT JSON-----');
  lines.push(block.trimEnd());
  lines.push('-----END CONTEXTUAL COMMIT-----\n');
  lines.push(`Context-Schema: ${ctx.schema || 'https://contextual-commits.dev/schema/v1.0'}`);
  lines.push('Context-Block-Format: json');
  lines.push(`Context-Block-Hash: ${hash}`);
  if (trailers['Policy-Pack']) lines.push(`Policy-Pack: ${trailers['Policy-Pack']}`);
  const message = lines.join('\n');
  return { message, blockHash: hash, next: 'Use this commit message locally or via your VCS client.' };
}

// --- dispatcher ---
async function handleMessage(msg) {
  const { id, method, params } = msg;
  try {
    switch (method) {
      case 'list_commits': return send(await list_commits(params||{}), id);
      case 'get_context': return send(await get_context(params||{}), id);
      case 'search_context': return send(await search_context(params||{}), id);
      case 'policy_pack': return send(await policy_pack(), id);
      case 'get_blob': return send(await get_blob(params||{}), id);
      case 'put_context': return send(await put_context(params||{}), id);
      default: return send(err(-32601, 'method not found'), id);
    }
  } catch (e) {
    return send(err(500, 'internal', String(e.message || e)), id);
  }
}
