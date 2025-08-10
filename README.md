# contextual-commits

A lightweight, vendor-neutral standard for attaching **why-context** to Git changes so AIs and humans can understand decision intent over time.

This repo defines:
- A minimal JSON schema (`schema/contextual-commit.schema.json`)
- Authoring conventions (`SPEC.md`)
- Examples (`examples/`)
- A validation GitHub Action
- Optional local hooks and a tiny template generator (`tools/`)

> Status: **v0.1-draft** — open to change.


## Inline commit-message mode (default)

This repo ships a **commit template** and **git hooks** to embed contextual metadata into the *same commit message*.

### Enable (once per repo)
```bash
# optional: use the template when your editor opens commit messages
git config commit.template .commit-template.txt

# install hooks locally
bash tools/install-hooks.sh
```

- The `prepare-commit-msg` hook adds a skeleton block if missing.
- The `commit-msg` hook computes/updates `Context-Block-Hash`.

### CI
`.github/workflows/validate-embedded-context.yml` extracts the block from the latest commit and validates it against the schema.


## Org Policy Packs (`.ccpolicy.yml`)

Use `.ccpolicy.yml` to declare your organization's compliance rules so both AIs and CI can enforce them.

Schema: `policy/ccpolicy.schema.json`

Example: see `.ccpolicy.yml`.

Validation:
```bash
npm install -g ajv-cli js-yaml
npx ajv validate -s policy/ccpolicy.schema.json -d .ccpolicy.yml
```

Stub enforcement:
```bash
node tools/policy-enforce.js .ccpolicy.yml
```

Integrate into CI to block merges on violations.


## Trailers (standard)
```
Context-Schema: https://contextual-commits.dev/schema/v1.0
Context-Block-Format: json|yaml
Context-Block-Hash: sha256:<digest>
Policy-Pack: org://your-org/policy/v1.0
```


**Adoption Guide:** see `docs/ADOPTION.md` for rollout steps, AI adapters, and CI gates.

## MCP Server (starter)

A minimal JSON-RPC-over-stdio server exposes contextual-commits to MCP-capable clients.

### Run locally
```bash
node mcp/server.js
# then send JSON-RPC messages, one per line, e.g.:
echo '{ "jsonrpc":"2.0","id":1,"method":"list_commits","params":{"range":"HEAD~50..HEAD","has_context":true} }' | node mcp/server.js
```

### Methods
- `list_commits({ range, limit, author, since, until, has_context })`
- `get_context({ sha })`
- `search_context({ query, k, filters })`
- `policy_pack()`
- `get_blob({ uri })` (disabled unless `CC_MCP_ENABLE_BLOBS=1`)
- `put_context({ context, subject, body, trailers })` (prepares a message; does not write to git)


## AI-first generator (makes the block for you)
Create a commit message (subject + embedded block + trailers) from staged changes:

```bash
git add -A
node tools/cc-generate.js --summary "Add VAT ID validation" --details "Fail fast in API layer; aligns with policy and prior decisions." > COMMIT_MSG.txt
git commit -F COMMIT_MSG.txt
```

- Infers `references` from branch (e.g., `ABC-123` or `#42`).
- Builds `code_refs` for changed files with snippet hashes.
- Inserts `Policy-Pack` trailer if `.ccpolicy.yml` is present or `--policy-pack` is passed.
- Computes `Context-Block-Hash` automatically (hooks will re-check).
