# Contextual Commits — v0.1-draft


# Design Intent (AI-Oriented, Human-Reviewed)

Contextual Commits is an **AI-to-AI metadata standard** with **human review gates**.

- **Produced by AIs/agents**: The contextual block is primarily *machine-authored* from the staged diff, policies, and repo signals.
- **Consumed by AIs/agents**: Tools and assistants parse it to plan changes, enforce policy, and retrieve prior rationale.
- **Reviewed by humans**: The block is embedded in the same commit message so reviewers see the “why” next to the “what.” Branch protection and CI ensure humans approve before merge.

Humans are *not required* to author the block manually. The format is **machine-first** (stable fields, hashes, URIs), while staying readable enough for review.

## Purpose
Capture the **intent, constraints, tradeoffs, and approvals** behind a change in a **machine-readable** but **human-friendly** form, so assistants can evolve codebases in line with org values.

## Scope
- Format + conventions for a per-commit context record.
- Transport options: a file in-tree (default), Git trailers, or Git notes.
- Validation + discoverability.

## Core Concepts
- **Record**: a JSON (or YAML) file describing the why-context of exactly one Git commit.
- **Location**: place records under `.cc/` (default) or `.contextual/` at repo root.
- **Naming**: `<short-hash>--context.json` (or `.yaml`) where `<short-hash>` is the 7–12 char prefix.
- **Linkage**: the record must include the **full commit SHA** and optionally PR number/URL.

## Minimal Required Fields
| Field | Type | Description |
|---|---|---|
| `schema` | string | URI/version of this spec, e.g. `https://contextual-commits.dev/schema/v0.1` |
| `commit.sha` | string | Full 40-char commit SHA |
| `intent.summary` | string | Short, imperative explanation of the *why* |
| `intent.details` | string | Rich explanation of rationale |
| `actors.authors` | array | People/bots that authored the change |
| `constraints` | array | Key constraints (perf, security, budget, deadlines) |
| `tradeoffs` | array | What was chosen and what was not |
| `impacts` | object | Expected impacts (perf, UX, security, cost) |
| `validation` | object | Evidence of safety: tests, benchmarks, sign-offs |
| `timestamp` | string | ISO 8601 time the context record was written |

Everything else is optional but encouraged.

## Extended Fields (optional)
- `alternatives`: considered options with reasons for rejection
- `approvals`: human or policy approvals (names, roles, ids)
- `requirements`: user/org intents, policies, tickets
- `prompts`: AI prompt snippets used to produce the change
- `environment`: versions of tools, SDKs, flags
- `links`: ADRs, issues, docs
- `bc_break`: whether breaking change and migration notes
- `localization`: i18n/l10n considerations
- `privacy_security`: data handling notes, threat model references



## Code References


## Blobs (large data, media, attachments)

Use `blobs[]` for large or binary artifacts linked to a commit, such as screenshots, diagrams, videos, audio notes, logs, or other attachments.

Each blob entry:
```json
{
  "role": "screenshot|diagram|video-demo|audio-note|attachment|other",
  "mediaType": "image/png",
  "uri": "s3://org-cc/context/…/a1b2…/shot.png",
  "size": 284512,
  "digest": "sha256:a1b2c3…",
  "created_at": "2025-08-10T12:34:56Z",
  "compression": "none",
  "encryption": { "alg": "AES-256-GCM", "key_id": "kms:…"},       // optional
  "preview": {
    "uri": "s3://…/shot.thumb.jpg",
    "mediaType": "image/jpeg",
    "size": 14231,
    "digest": "sha256:d3e4…",
    "width": 320,
    "height": 200
  },
  "text": {
    "alt_text": "Before/after of validation error banner",
    "caption": "UI change requested by Design in INC-1042",
    "ocr": "Invalid email address…",
    "transcript": "…",
    "language": "en"
  },
  "media": {
    "width": 1280,
    "height": 720,
    "duration_ms": 9300,
    "fps": 30
  },
  "provenance": {
    "source": "Figma|ScreenCapture|Zoom|Camera|CI artifact",
    "created_by": "alice@example.com",
    "license": "internal",
    "original_url": "https://figma.com/file/…",
    "redactions": ["faces", "customer-email"]
  },
  "privacy": "public|internal|confidential",
  "notes": "Masking applied; see design review 2025-08-08"
}
```

**Guidelines**:
- Keep `alt_text` and `caption` filled for accessibility.
- Include `digest` for integrity verification.
- Use `preview` for thumbnails or downsized media.
- Store large binaries externally (LFS, S3, etc.) — do not inline raw binary in Git.
 (`code_refs`)

Use `code_refs` to point at **specific code elements** (methods, functions, classes, fields, files, or blocks) with multiple redundant anchors so links survive refactors.

Each item:
```json
{
  "type": "method|function|class|field|variable|constant|file|block",
  "language": "python|java|ts|go|...",
  "symbol": "UserService.getUserById",
  "symbol_id": "urn:code:repo:UserService:getUserById:v1",
  "file": "src/services/user_service.py",
  "line_start": 42,
  "line_end": 55,
  "signature": "def getUserById(self, id: int) -> User",
  "snippet": "return self._repo.get(id)  # ...",
  "snippet_hash": "sha1:5a0b2c97...",
  "status": "active",
  "notes": "Added parameter validation and logging"
}
```

**Anchoring Strategy**
- Always include **symbol** and **signature** where possible.
- Include a short **snippet** (3–10 lines) and its **sha1** as `snippet_hash`.
- Consumers SHOULD attempt re-anchoring by symbol → signature → snippet hash → fuzzy search.
- If a referenced element is removed, set `status: "removed"` (do not delete the reference).

**Stable IDs**
- For large repos, integrate with an indexer (LSP/LSIF/tree-sitter) and set `symbol_id` as a stable identifier across renames/moves.


## References (issues, bugs, incidents, emails, chats, docs)

Use the `references` array to **link external artifacts** that informed or resulted from this change.

Each item:
```json
{
  "type": "issue|bug|ticket|incident|prs|commit|email|chat|doc|runbook|design|spec|other",
  "system": "GitHub|Jira|Linear|ServiceNow|PagerDuty|Slack|Teams|Gmail|Confluence|...",
  "id": "ISSUE-123",
  "url": "https://tracker.example.com/browse/ISSUE-123",
  "title": "Fix null deref in payment handler",
  "channel": "#oncall-incidents",
  "thread": "1712775834.029300",   // chat ts or email Message-ID
  "created_at": "2025-08-10T11:58:00Z",
  "privacy": "public|internal|confidential",
  "notes": "Primary context discussion happened here"
}
```

**Conventions**:
- Prefer stable **URLs**; include `system` and `id` for resiliency.
- For **emails**, use the RFC 5322 `Message-ID` in `thread` when possible.
- For **chats**, use the platform thread/timestamp identifier.
- Keep PII/secrets out of titles/notes; set `privacy` accordingly.



## Code References


## Blobs (large data, media, attachments)

Use `blobs[]` for large or binary artifacts linked to a commit, such as screenshots, diagrams, videos, audio notes, logs, or other attachments.

Each blob entry:
```json
{
  "role": "screenshot|diagram|video-demo|audio-note|attachment|other",
  "mediaType": "image/png",
  "uri": "s3://org-cc/context/…/a1b2…/shot.png",
  "size": 284512,
  "digest": "sha256:a1b2c3…",
  "created_at": "2025-08-10T12:34:56Z",
  "compression": "none",
  "encryption": { "alg": "AES-256-GCM", "key_id": "kms:…"},       // optional
  "preview": {
    "uri": "s3://…/shot.thumb.jpg",
    "mediaType": "image/jpeg",
    "size": 14231,
    "digest": "sha256:d3e4…",
    "width": 320,
    "height": 200
  },
  "text": {
    "alt_text": "Before/after of validation error banner",
    "caption": "UI change requested by Design in INC-1042",
    "ocr": "Invalid email address…",
    "transcript": "…",
    "language": "en"
  },
  "media": {
    "width": 1280,
    "height": 720,
    "duration_ms": 9300,
    "fps": 30
  },
  "provenance": {
    "source": "Figma|ScreenCapture|Zoom|Camera|CI artifact",
    "created_by": "alice@example.com",
    "license": "internal",
    "original_url": "https://figma.com/file/…",
    "redactions": ["faces", "customer-email"]
  },
  "privacy": "public|internal|confidential",
  "notes": "Masking applied; see design review 2025-08-08"
}
```

**Guidelines**:
- Keep `alt_text` and `caption` filled for accessibility.
- Include `digest` for integrity verification.
- Use `preview` for thumbnails or downsized media.
- Store large binaries externally (LFS, S3, etc.) — do not inline raw binary in Git.
 (`code_refs`)

Use `code_refs` to anchor context to specific code elements (methods, functions, fields, classes, files, blocks).

### Why multiple anchors matter
Code moves, renames, or is deleted. To keep links useful, store **multiple identifiers**:
- **symbol**: Fully qualified name (`package.Class.method`)
- **signature**: Full method/field declaration
- **snippet**: A few surrounding lines of code
- **snippet_hash**: Hash of snippet for re-anchoring
- **symbol_id**: Stable ID from code indexer (if available)
- **status**: `active`, `removed`, or `renamed`

### Example
```json
"code_refs": [
  {
    "type": "method",
    "language": "python",
    "symbol": "UserService.getUserById",
    "symbol_id": "urn:code:repo:UserService:getUserById:v1",
    "file": "src/services/user_service.py",
    "line_start": 42,
    "line_end": 55,
    "signature": "def getUserById(self, id: int) -> User",
    "snippet": "return self._repo.get(id)",
    "snippet_hash": "e5b4c8d...",
    "status": "active",
    "notes": "Added parameter validation and logging"
  }
]
```

### Matching after code changes
Consumers should:
1. Retrieve original code at the recorded commit SHA.
2. Try to find by `symbol` in the latest code.
3. Fallback to matching `snippet_hash` or fuzzy search on `signature`/`snippet`.
4. Mark `status` accordingly if deleted/renamed.



## Primary Transport: Commit Message (Inline)

Context is embedded **inside the same Git commit** via a structured block in the commit message plus standardized trailers.
No separate “context commit” is required.

**Message layout**

```
<type>(<scope>): <subject>

<freeform body>

-----BEGIN CONTEXTUAL COMMIT JSON-----
{ 
  "schema": "https://contextual-commits.dev/schema/v0.1",
  "commit": { "sha": "<full sha>" },
  "intent": { "summary": "…", "details": "…" },
  "actors": { "authors": ["…"] },
  "constraints": ["…"],
  "tradeoffs": ["…"],
  "impacts": { "security": "…" },
  "validation": { "tests_added": ["…"] },
  "references": [ /* optional */ ],
  "code_refs": [ /* optional */ ],
  "storage": { "policy": "hybrid", "max_inline_bytes": 65536 },
  "blobs": [ /* external media pointers */ ],
  "timestamp": "2025-08-10T12:00:00Z"
}
-----END CONTEXTUAL COMMIT-----

Context-Schema: https://contextual-commits.dev/schema/v0.1
Context-Block-Format: json
Context-Block-Hash: sha256:<digest of the JSON block bytes>
AI-Produced: yes
Human-Review: required
```

**Parsing algorithm (consumers SHOULD):**
1. Read trailers. Confirm `Context-Block-Format` and locate the block between
   `-----BEGIN CONTEXTUAL COMMIT <FORMAT>-----` and `-----END CONTEXTUAL COMMIT-----`.
2. Compute `sha256` of the block bytes and compare with `Context-Block-Hash`.
3. Parse JSON (or YAML if `Context-Block-Format: yaml`) as the context record.
4. If `blobs[]` are present, they may be fetched on-demand and verified by `digest`.
5. If no inline block exists but a `Context-URI` trailer is present, fetch external record (fallback).

**Limits & guidance**
- Keep inline blocks ≤ ~64KB. Put big content in `blobs[]` and reference by digest.
- Commit signing (GPG/Sigstore) is RECOMMENDED to protect message integrity.
- Avoid secrets/PII; mark `privacy` fields and prefer off-repo encrypted blobs when needed.


## Transport Options
1) **In-repo file (recommended)**: `.cc/<shortsha>--context.json` committed in the same commit as code or the immediate follow-up commit.
2) **Git trailers**: include a `Context-File: .cc/<shortsha>--context.json` trailer in the commit message and store the JSON file.
3) **Git notes**: store the JSON as a git note under `refs/notes/context`. Provide a `Context-Note: yes` trailer.

## Commit Message Convention (compatible with Conventional Commits)
```
<type>(<scope>): <subject>

<freeform body>

Context-File: .cc/abc1234--context.json
Context-Schema: https://contextual-commits.dev/schema/v0.1
Context-SHA: 0123456789abcdef0123456789abcdef01234567
```
Trailers are discoverable via `git log --format='%(trailers:key=Context-File)'`.

## Discovery
Consumers SHOULD search in this order:
1. Trailers in the commit message.
2. `.cc/<shortsha>--context.json` in-tree at the commit.
3. Git notes under `refs/notes/context`.

## YAML Support
Files MAY be YAML; producers MUST set `schema` and consumers MUST accept either MIME type.

## Versioning
This spec uses semver (`vMAJOR.MINOR`). Breaking changes increment MAJOR; compatible additions increment MINOR.


## Large Payloads & Media (`blobs`) and `storage`

Context can include **rich media** (screenshots, diagrams, demo videos, audio notes) or bulky artifacts (logs, transcripts). Keep the record small and link to large/binary data via `blobs[]` with strong metadata (size, digest, media type).

**Do:**
- Use `storage.policy: hybrid` (inline small text; externalize big binaries).
- Provide `sha256` (or better) in `digest` and verify on fetch.
- Include `text.alt_text` and `text.transcript` for accessibility and fast AI reasoning.
- Provide a small `preview` (thumbnail, low-res clip) for PR UX.
- Mark `privacy` and document any `provenance.redactions`.

**Where to store:**
- Git LFS (`lfs://…`), object stores (`s3://…`, `gs://…`), artifact registries, or `file://` for in-repo `.cc/blobs/` during local dev.


## Security & Privacy
- Avoid secrets, PII, or proprietary data in context files.
- If sensitive, prefer Git notes (out-of-tree) and repo access controls.
- Consider encrypting context files and storing keys outside the repo.

## License and Attribution
The spec (docs/schema) is **CC BY 4.0**. Reference implementation code is **MIT**.


## Conformance Levels

- **L1-minimal (MUST):** `schema`, `commit.sha`, `intent.summary`, `intent.details`, `actors.authors`, `timestamp`.
- **L2-standard (SHOULD):** All L1 + `constraints`, `tradeoffs`, `impacts`, `validation`, `references`, `code_refs`, `conformance: "L2-standard"`.
- **L3-advanced (MAY):** All L2 + `storage`, `blobs`, `access`, `encryption`, `policy`, `compliance`, `provenance`, `compaction`, `extensions`, `conformance: "L3-advanced"`.

Consumers SHOULD gracefully parse any level; producers SHOULD target L2 or higher.

## Stable Schema URIs

Pin exact versions, e.g. `https://contextual-commits.dev/schema/v1.0`. A `latest` alias may exist but MUST NOT be used in committed records.

## Policy Identification

Add a trailer pointing to the active policy pack:

```
Policy-Pack: org://your-org/policy/v1.0
```

Also include an optional `policy.pack` field in the record.

## SBOM & ADR Links

Use `references.type = "sbom"` for SPDX/CycloneDX manifests and `references.type = "adr"` to link Architecture Decision Records.

## Git Notes Discovery (Fallback)

In addition to inline commit message blocks, consumers MAY look under `refs/notes/context` for an attached JSON/YAML record.

## Performance Limits

- Inline block ≤ **64 KB** (RECOMMENDED).
- Trailer section ≤ **8 KB** (RECOMMENDED).
- Prefer external blobs for media or large text.

## Governance

- Changes follow `/rfc` proposals; the steering doc defines versioning and voting.
- Maintain a conformance test suite with **good** and **bad** samples under `/conformance`.
