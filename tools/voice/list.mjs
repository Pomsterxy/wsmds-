// Schreibt alle Sätze, die eine Aufnahme brauchen, als JSON nach stdout.
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const v = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { allClips } = await v.ssrLoadModule('/src/moderator/clips.ts');
const { clipKey } = await v.ssrLoadModule('/src/moderator/recorded.ts');
const { STANDARD_RULES } = await v.ssrLoadModule('/src/game/rules.ts');
const questions = JSON.parse(readFileSync('src/questions/base-questions.json', 'utf8'));
console.log(JSON.stringify(allClips(questions, STANDARD_RULES.targetPoints).map((c) => ({ ...c, key: clipKey(c.text) })), null, 1));
await v.close();
