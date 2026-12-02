#!/usr/bin/env node
// Checks that every ADR in docs/adr/ is numbered without gaps and listed in docs/adr/README.md with its status.
//
//   node scripts/check-adrs.js      (part of npm run check)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = fileURLToPath(new URL('../docs/adr/', import.meta.url));
const index = readFileSync(join(DIR, 'README.md'), 'utf8');
const files = readdirSync(DIR)
    .filter(name => /^\d{4}-.+\.md$/.test(name))
    .sort();

const problems = [];
files.forEach((file, i) => {
    const number = String(i + 1).padStart(4, '0');
    if (!file.startsWith(`${number}-`)) problems.push(`${file}: expected number ${number}; the numbers have a gap or a double.`);
    const text = readFileSync(join(DIR, file), 'utf8');
    const status = text.match(/^- \*\*Status:\*\* (.+)$/m)?.[1];
    if (!text.startsWith(`# ${file.slice(0, 4)}. `)) problems.push(`${file}: the title should start with "# ${file.slice(0, 4)}. ".`);
    if (!status) problems.push(`${file}: has no "- **Status:**" line.`);
    if (!/^- \*\*Date:\*\* \d{4}-\d{2}-\d{2}/m.test(text)) problems.push(`${file}: has no "- **Date:**" line.`);
    if (!index.includes(`](${file})`)) problems.push(`${file}: is not in the table in docs/adr/README.md.`);
});
for (const [, file] of index.matchAll(/\]\((\d{4}-[^)]+\.md)\)/g)) {
    if (!files.includes(file)) problems.push(`docs/adr/README.md links to ${file}, which does not exist.`);
}

if (problems.length) {
    console.error(`✖ ADRs:\n  ${problems.join('\n  ')}`);
    process.exit(1);
}
console.log(`ADRs: ${files.length} decisions, all listed.`);
