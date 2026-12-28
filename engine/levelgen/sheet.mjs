// node levelgen/sheet.mjs set-a -> out/set-a.svg : every board of a set with its author line coloured by speed
import fs from 'fs'; import { plot } from './plot.mjs';
const name = process.argv[2] || 'set-a', out = new URL('./out/', import.meta.url), boards = JSON.parse(fs.readFileSync(new URL(name + '.json', out)));
fs.writeFileSync(new URL(name + '.svg', out), plot(boards.map((L) => ({ level: L, title: `${L.name}: ${L.turns} turn${L.turns > 1 ? 's' : ''}`, sub: `author ${L.medals.author} s, gold ${L.medals.gold} s` })), 4, +process.argv[3] || 8));
