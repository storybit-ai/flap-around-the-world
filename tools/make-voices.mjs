// Records every line the game says with an ElevenLabs voice, into voice/. The game then uses those files by itself.
//   ELEVENLABS_API_KEY=... node tools/make-voices.mjs --list                 see your voices
//   ELEVENLABS_API_KEY=... node tools/make-voices.mjs --voice ID             record (skips lines already recorded)
//   --voice-es ID   a different voice for Spanish      --limit 5   try a few lines first      --dry   only count
// Player names stay on this computer unless you add --names, which sends the first names to ElevenLabs too.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { COUNTRIES } from '../js/countries.js';
import { allLines } from '../js/words.js';

const args = process.argv.slice(2), has = (k) => args.includes(k), val = (k) => (has(k) ? args[args.indexOf(k) + 1] : null);
const key = process.env.ELEVENLABS_API_KEY, api = 'https://api.elevenlabs.io/v1', dir = new URL('../voice/', import.meta.url);
const lines = allLines(COUNTRIES); if (has('--names')) for (const [, name] of (await readFile(new URL('../js/family.js', import.meta.url), 'utf8').catch(() => readFile(new URL('../js/profiles.js', import.meta.url), 'utf8'))).matchAll(/ name: '([^']+)'/g)) lines.push([`${name}!`, 'en'], [`${name}, raise your hand!`, 'en']);
const manifest = await readFile(new URL('manifest.json', dir), 'utf8').then(JSON.parse, () => ({}));
const todo = lines.filter(([t]) => !manifest[t]).slice(0, +val('--limit') || Infinity);
console.log(`${lines.length} lines, ${todo.length} to record, ${todo.reduce((n, [t]) => n + t.length, 0)} characters.`);
if (has('--dry')) process.exit();
if (!key) { console.error('Set ELEVENLABS_API_KEY first.'); process.exit(1); }
const ok = async (res) => { if (!res.ok) throw new Error(`ElevenLabs said ${res.status}: ${(await res.text()).slice(0, 300)}`); return res; };
if (has('--list') || !val('--voice')) {
  const { voices } = await (await ok(await fetch(`${api}/voices`, { headers: { 'xi-api-key': key } }))).json();
  voices.forEach((v) => console.log(v.voice_id, v.name, Object.values(v.labels ?? {}).join(', '))); console.log('\nPick one with --voice ID'); process.exit();
}
await mkdir(dir, { recursive: true });
for (const [text, lang] of todo) {
  const voice = (lang === 'es' && val('--voice-es')) || val('--voice'), file = `${createHash('sha1').update(text).digest('hex').slice(0, 12)}.mp3`;
  const res = await ok(await fetch(`${api}/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.4, similarity_boost: 0.75, style: 0.35 } }) }));
  await writeFile(new URL(file, dir), Buffer.from(await res.arrayBuffer())); manifest[text] = file;
  await writeFile(new URL('manifest.json', dir), JSON.stringify(manifest, null, 1)); console.log('✓', text);      // saved after each line, so stopping is safe
}
