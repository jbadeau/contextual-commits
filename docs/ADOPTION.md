# Adoption Guide — Contextual Commits (v0.2)

This guide shows how to roll out the spec so **AIs generate context** and **humans review/merge**, with privacy and policy controls.

---

## Phased rollout

### Phase 1 — Pilot (one repo/service)
- Enable commit template and hooks:
  ```bash
  git config commit.template .commit-template.txt
  bash tools/install-hooks.sh
  ```
- Turn on CI checks:
  - `validate-embedded-context.yml` (schema)
  - `conformance.yml` (samples)
- Add a minimal `.ccpolicy.yml` (deny lists + coverage gates).
- Ask contributors to keep context blocks short; attach big artifacts via `blobs[]`.

**Success criteria:** 90% of PRs include a valid block; no secrets in inline blocks.

---

### Phase 2 — Enforce
- Protect `main` with required checks (schema + tests + policy).
- Require at least one human approval; label AI PRs (if using a bot).
- Add DLP pre-commit and secret scanning in CI.
- Introduce encrypted `blobs[]` for sensitive context; store in S3/GCS/LFS.

**Success criteria:** policy violations blocked; sensitive data stays private.

---

### Phase 3 — Scale
- Adopt conformance levels:
  - L1 for infra/config repos
  - L2 for app repos
  - L3 for regulated/critical repos
- Index historical context for RAG:
  ```bash
  node tools/cc-index.js HEAD~100..HEAD _cc-index.ndjson
  ```
- Publish your policy pack at a stable URI and bump versions via RFCs.

---

## Getting AIs to **use** and **respect** the spec

You need only two levers: **adapters** (so AIs produce/consume the format) and **gates** (so CI enforces it).

### 1) Chat-style assistants (terminal or web)
**System prompt snippet (prepend once):**
> You MUST include a Contextual Commit block in commit messages following the spec at https://contextual-commits.dev/schema/v1.0. Produce a JSON block between BEGIN/END markers plus trailers. Respect `.ccpolicy.yml` (deny lists, coverage, vulnerabilities). Keep inline content ≤ 64KB; move bulky media to `blobs[]` and reference with digests.

**User prompt template:**
> Given the staged changes, write:
> 1) commit subject + body,
> 2) a JSON Contextual Commit block (intent, constraints, tradeoffs, references, code_refs…),
> 3) trailers (Context-Schema, Context-Block-Format, Context-Block-Hash placeholder).
> Do NOT introduce banned technologies/licenses from `.ccpolicy.yml`. Add/adjust tests to satisfy coverage gates.

Then run the hooks to auto-fill `Context-Block-Hash`.

### 2) IDE assistants (Copilot-like)
- Use the **commit template** so the editor opens with the block skeleton.
- Add a post-commit command that calls `tools/commit-message-parser.js` to verify the hash and schema.
- Optional: a small extension that inserts `code_refs` from selected code (symbol + snippet hash).

### 3) Repo bots / agents
- Ensure the bot commits with the **inline block** and provenance trailers.
- On PR creation, CI runs:
  - Extract block → validate schema (AJV)
  - Policy enforcement (`tools/policy-enforce.js` + scanners)
  - Tests + coverage thresholds
- Block merge until checks and human review pass.

### 4) Retrieval for planning
- Before generating code, agents should search recent `_cc-index.ndjson` (or your embeddings store) for related **intent/constraints** and **code_refs**.
- Prefer solutions consistent with prior decisions; if conflicting, explain why in `tradeoffs` and `intent.details`.

---

## “Respect the spec” contract for AIs

- **Output**: a valid JSON block between `BEGIN/END` + required trailers.
- **Integrity**: accept that hooks will compute `Context-Block-Hash`; do not alter the block after hashing.
- **Policy**: load `.ccpolicy.yml` and avoid denylists; add tests to meet coverage gates.
- **Privacy**: no secrets or PII inline; store sensitive detail in encrypted `blobs[]` and reference by digest.
- **Anchors**: include `code_refs` with symbols, signatures, and snippet hashes so links survive refactors.
- **Evidence**: populate `validation` and, when available, `compliance` (link reports via `blobs[]`).

---

## Minimal adapter (pseudo-code)

```ts
// gather context
const ctx = {
  schema: "https://contextual-commits.dev/schema/v1.0",
  conformance: "L2-standard",
  commit: { sha: FULL_SHA },
  intent: { summary, details },
  actors: { authors: ["bot@org"] },
  constraints, tradeoffs, references, code_refs,
  policy: { pack: "org://your-org/policy/v1.0" },
  timestamp: new Date().toISOString()
};

// assemble commit message
const block = JSON.stringify(ctx, null, 2) + "\n";
const body = `${subject}\n\n${freeform}\n\n-----BEGIN CONTEXTUAL COMMIT JSON-----\n${block}-----END CONTEXTUAL COMMIT-----\n\nContext-Schema: https://contextual-commits.dev/schema/v1.0\nContext-Block-Format: json\nContext-Block-Hash: sha256:REPLACEME\n`;

// write to .git/COMMIT_EDITMSG or pass to `git commit -m`
```

Hooks will replace `REPLACEME` with the actual hash. CI validates and enforces policy.

---

## Team playbook (checklist)

- [ ] Enable template + hooks
- [ ] Add `.ccpolicy.yml` (start small; iterate)
- [ ] Turn on schema & policy checks in CI
- [ ] Require human approval on protected branches
- [ ] Index context for retrieval
- [ ] Measure: % commits with context, PR cycle time, rollback rate

---

## FAQ

**Q: Won’t commit messages get huge?**  
A: Keep the inline block ≤ 64KB; put large media and transcripts in `blobs[]` with hashes and URIs.

**Q: Is this readable for humans?**  
A: Yes—JSON is skimmable in PRs, and the block is optional in day‑to‑day viewing.

**Q: How do we keep secrets out?**  
A: Pre-commit DLP and CI secret scanners; encrypt sensitive context off-repo and reference it.

**Q: What about legacy commits?**  
A: Use `tools/cc-backfill.js` to seed minimal L1 records; improve gradually on touched files.
