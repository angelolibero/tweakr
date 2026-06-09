#!/usr/bin/env node
// Guard the central promise: there is NO AI in the tool itself.
//
// Tweakr's whole pitch is that edits are deterministic byte-range rewrites —
// no model calls, no tokens, no network round-trips in the edit path. This
// script makes that a *checked invariant* instead of a claim: it scans the
// engine (tweakr/) for AI SDKs and outbound HTTP clients and fails the build if
// any appear. Wired into CI (.github/workflows/ci.yml), so a PR that smuggles
// in a fetch() to some model API turns the pipeline red.
//
// The local WebSocket bridge (the `ws` package, used only to talk to the dev
// server on localhost) is allowed — that is not a network call to a provider.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const SCAN_DIR = path.join(root, 'tweakr');
const EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs']);

// Each rule: a label and a regex. Hit on any → fail.
const FORBIDDEN = [
  { label: 'AI provider (OpenAI)', re: /\bopenai\b/i },
  { label: 'AI provider (Anthropic)', re: /\banthropic\b/i },
  { label: 'AI provider (Cohere)', re: /\bcohere\b/i },
  { label: 'AI provider (Google AI / Gemini)', re: /@google\/gen|generativelanguage|\bgemini\b/i },
  { label: 'AI provider (Hugging Face)', re: /huggingface/i },
  { label: 'LLM/prompt machinery', re: /\b(llm|chatcompletion|completions?\.create|systemPrompt|promptTokens)\b/i },
  { label: 'outbound HTTP: fetch()', re: /(?<![\w.])fetch\s*\(/ },
  { label: 'outbound HTTP: axios', re: /\baxios\b/ },
  { label: 'outbound HTTP: XMLHttpRequest', re: /\bXMLHttpRequest\b/ },
  { label: 'outbound HTTP: node http(s).request', re: /\bhttps?\.request\s*\(/ },
  { label: 'provider API host', re: /api\.(openai|anthropic|cohere|mistral|groq)\.com/i },
];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const full = path.join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else if (EXTS.has(path.extname(name))) out.push(full);
  }
  return out;
}

const violations = [];
for (const file of walk(SCAN_DIR)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const rule of FORBIDDEN) {
      if (rule.re.test(line)) {
        violations.push({
          file: path.relative(root, file),
          line: i + 1,
          label: rule.label,
          text: line.trim().slice(0, 100),
        });
      }
    }
  });
}

if (violations.length > 0) {
  console.error('\n✗ no-AI guard FAILED — the edit path must stay deterministic.\n');
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.label}]`);
    console.error(`    ${v.text}`);
  }
  console.error(
    `\n${violations.length} forbidden reference(s) found under tweakr/.\n` +
      'Tweakr edits are byte-range rewrites — keep model SDKs and outbound\n' +
      'HTTP out of the engine. (Need generative work? That belongs in your\n' +
      'own agent, outside this tool.)\n',
  );
  process.exit(1);
}

console.log('✓ no-AI guard passed — tweakr/ contains no model SDKs or outbound HTTP.');
