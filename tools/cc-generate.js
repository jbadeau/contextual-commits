#!/usr/bin/env node
// cc-generate.js
// Build a contextual commit message from staged changes (+ optional hints).
// Usage: node tools/cc-generate.js --summary "..." --details "..." [--policy-pack org://...] > COMMIT_MSG.txt
// Then: git commit -F COMMIT_MSG.txt

import { execSync } from 'child_process';
import fs from 'fs';
import crypto from 'crypto';

function sh(cmd) { return execSync(cmd, {encoding:'utf8'}).trim(); }
function trySh(cmd) { try { return sh(cmd); } catch { return ''; } }

// Args
const args = process.argv.slice(2);
function arg(name, d='') {
  const i = args.indexOf(name);
  if (i >= 0 && args[i+1]) return args[i+1];
  return d;
}
const A_SUMMARY = arg('--summary') || 'Describe change';
const A_DETAILS = arg('--details') || 'Explain the why, constraints, and tradeoffs.';
const A_POLICY = arg('--policy-pack') || '';

// Gather repo info
const BRANCH = trySh('git rev-parse --abbrev-ref HEAD');
const SHORT_SHA = trySh('git rev-parse --short=12 HEAD') || 'TBD';
const FULL_SHA = trySh('git rev-parse HEAD') || 'TBD';
const AUTHOR = trySh('git config user.email') || 'unknown@local';

// Staged diff
const DIFF = trySh('git diff --cached -U0');
const NAME_STATUS = trySh('git diff --cached --name-status');
const files = NAME_STATUS.split('\n').filter(Boolean).map(line => {
  const [status, file] = line.split(/\s+/, 2);
  return { status, file };
});

// Heuristic code_refs from hunks (file + small snippet hash of added/changed lines)
const code_refs = [];
if (DIFF) {
  const fileBlocks = DIFF.split('\ndiff --git ').slice(1).map(b => 'diff --git ' + b);
  for (const block of fileBlocks) {
    const header = block.split('\n', 1)[0];
    const m = header.match(/ a\/(.+?) b\/(.+)$/);
    const file = m ? m[2] : null;
    if (!file) continue;
    // Collect changed lines
    const snippetLines = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('@@')) continue;
      if (line.startsWith('+') && !line.startsWith('+++')) snippetLines.push(line.slice(1));
    }
    const snippet = snippetLines.slice(0, 20).join('\n');
    const hash = 'sha1:' + crypto.createHash('sha1').update(snippet).digest('hex');
    code_refs.push({
      type: "file",
      file,
      line_start: 1,
      line_end: Math.max(1, snippetLines.length),
      snippet: snippet.slice(0, 500),
      snippet_hash: hash,
      status: "active"
    });
  }
}

// References: infer issue ID from branch like ABC-123 or #123
const references = [];
const issueFromBranch = (BRANCH.match(/([A-Z]+-\d+)/) || [,''])[1];
if (issueFromBranch) references.push({ type: "issue", system: "Jira", id: issueFromBranch });
const issueFromBranchNum = (BRANCH.match(/#(\d{1,7})/) || [,''])[1];
if (issueFromBranchNum) references.push({ type: "issue", system: "GitHub", id: Number(issueFromBranchNum) });

// Try to read policy pack pointer
let policy = null;
if (fs.existsSync('.ccpolicy.yml')) {
  policy = { pack: A_POLICY || 'org://local/policy/v1.0' };
} else if (A_POLICY) {
  policy = { pack: A_POLICY };
}

// Build block
const now = new Date().toISOString();
const ctx = {
  schema: "https://contextual-commits.dev/schema/v1.0",
  conformance: "L2-standard",
  commit: { sha: FULL_SHA },
  intent: { summary: A_SUMMARY, details: A_DETAILS },
  actors: { authors: [AUTHOR] },
  constraints: [],
  tradeoffs: [],
  impacts: {},
  validation: {},
  references,
  code_refs,
  policy,
  timestamp: now
};
const block = JSON.stringify(ctx, null, 2) + '\n';
const blockHash = 'sha256:' + crypto.createHash('sha256').update(block, 'utf8').digest('hex');

// Compose full commit message
const subject = A_SUMMARY.length > 0 ? `feat: ${A_SUMMARY}` : 'chore: update';
const body = `\n${A_DETAILS}\n`;
const msg = [
  subject,
  body,
  '-----BEGIN CONTEXTUAL COMMIT JSON-----',
  block.trimEnd(),
  '-----END CONTEXTUAL COMMIT-----',
  '',
  'Context-Schema: https://contextual-commits.dev/schema/v1.0',
  'Context-Block-Format: json',
  `Context-Block-Hash: ${blockHash}`,
  ...(policy && policy.pack ? [`Policy-Pack: ${policy.pack}`] : [])
].join('\n');

process.stdout.write(msg + '\n');
