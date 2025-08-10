# Contributing

- Open an issue for proposals.
- For schema changes, update `schema/contextual-commit.schema.json` and examples.
- Run validation locally: `node tools/validate.js` or `npx ajv-cli validate -s schema/contextual-commit.schema.json -d "examples/*.json"`.
- Add tests and keep examples realistic.
