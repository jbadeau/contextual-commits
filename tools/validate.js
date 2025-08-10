#!/usr/bin/env node
// Minimal local validator using ajv
const fs = require('fs');
const Ajv = require('ajv');
const ajv = new Ajv({allErrors:true, strict:false});

const schema = JSON.parse(fs.readFileSync('schema/contextual-commit.schema.json','utf8'));
const pattern = process.argv[2] || 'examples';
const files = fs.readdirSync(pattern).filter(f=>f.endsWith('.json')).map(f=>`${pattern}/${f}`);

let ok = true;
for (const f of files) {
  const data = JSON.parse(fs.readFileSync(f,'utf8'));
  const validate = ajv.compile(schema);
  const valid = validate(data);
  if (!valid) {
    ok = false;
    console.error(`❌ ${f}`);
    console.error(validate.errors);
  } else {
    console.log(`✅ ${f}`);
  }
}
if (!ok) process.exit(1);
