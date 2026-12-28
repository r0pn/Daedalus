// Wrap one Daedalus web build into the app: www/index.html = the build + shim/native.js, injected before the game's script.
// Usage: node tools/wrap.mjs [path/to/daedalus-MMDD-HHMM.html]
// With no path it takes the newest build in ../engine/dist, then /mnt/project-files/daedalus/dist.
// It also sets the iOS build number (CFBundleVersion) from the build's name, so each TestFlight upload counts up.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const newest = (dir) => { try { return fs.readdirSync(dir).filter((f) => /^daedalus-\d{4}-\d{4}\.html$/.test(f)).sort().map((f) => path.join(dir, f)).pop(); } catch { return undefined; } };
const src = process.argv[2] || newest(path.join(APP, '../engine/dist')) || newest('/mnt/project-files/daedalus/dist');
if (!src || !fs.existsSync(src)) { console.error('no build found: build the engine first (bash engine/tools/build.sh) or pass a path'); process.exit(1); }

const pkg = JSON.parse(fs.readFileSync(path.join(APP, 'package.json'), 'utf8'));
const shim = fs.readFileSync(path.join(APP, 'shim/native.js'), 'utf8').replace("'/*APPVER*/'", JSON.stringify(pkg.version));
let html = fs.readFileSync(src, 'utf8');
const at = html.indexOf('<meta charset="utf-8">');
if (at < 0) { console.error('build has no <meta charset="utf-8">: page layout changed, update wrap.mjs'); process.exit(1); }
if (/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/<script type="module">[\s\S]*<\/script>/, ''))) console.warn('warning: the page shell names a web address; the app must play offline');
const cut = at + '<meta charset="utf-8">'.length;
html = html.slice(0, cut) + '\n<script>/* Daedalus app shell ' + pkg.version + ' */\n' + shim.replace(/<\/script>/g, '<\\/script>') + '</script>' + html.slice(cut);
fs.mkdirSync(path.join(APP, 'www'), { recursive: true });
fs.writeFileSync(path.join(APP, 'www/index.html'), html);

// build number: 2026 12 28 0153 -> 202612280153 (one whole number that always grows)
const name = path.basename(src, '.html'), m = name.match(/(\d{4})-(\d{4})$/);
const year = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric' }).format(new Date());
const buildNo = m ? year + m[1] + m[2] : String(Date.now());
const pbx = path.join(APP, 'ios/App/App.xcodeproj/project.pbxproj');
if (fs.existsSync(pbx)) fs.writeFileSync(pbx, fs.readFileSync(pbx, 'utf8').replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${buildNo};`));
fs.writeFileSync(path.join(APP, 'www/build.txt'), `${name}\napp ${pkg.version}\nbuild number ${buildNo}\n`);
console.log(`wrapped ${name} -> www/index.html (${(html.length / 1e6).toFixed(2)} MB), app ${pkg.version}, build number ${buildNo}`);
