#!/usr/bin/env node
// Prints deny-list hashes for names read from standard input, one name per line, as the
// comma-separated value for `npx wrangler secret put BLOCKED_HASHES` and ask/.dev.vars.
// Run it, type the names, then end the input (Ctrl+D; on Windows Ctrl+Z, then Enter).
// Nothing is written to disk.
import { fnv1a, norm } from '../src/guard.js';

let input = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) input += chunk;
const hashes = [...new Set(input.split(/\r?\n/).map(norm).filter(Boolean).map(fnv1a))];
if (!hashes.length) {
  console.error('hash-names: no names on standard input');
  process.exit(1);
}
console.log(hashes.join(','));
