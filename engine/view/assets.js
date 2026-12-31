// The pictures the view uses, by name. Weather recipes and materials name them; nothing else imports image files.
import dawn from '../assets/sky-dawn.jpg'; import noon from '../assets/sky-noon.jpg'; import dusk from '../assets/sky-dusk.jpg';
import rain from '../assets/sky-rain.jpg'; import snow from '../assets/sky-snow.jpg'; import sand from '../assets/sky-sand.jpg';
import birchCol from '../assets/birch-col.jpg'; import birchBump from '../assets/birch-bump.jpg';
import bronzeCol from '../assets/bronze-col.jpg'; import bronzeBump from '../assets/bronze-bump.jpg'; import bronzeRough from '../assets/bronze-rough.jpg';
import scratchM from '../assets/scratch-m.jpg'; import frostCol from '../assets/frost-col.jpg'; import frostBump from '../assets/frost-bump.jpg';
import walnutCol from '../assets/walnut-col.jpg'; import walnutBump from '../assets/walnut-bump.jpg'; import sandCol from '../assets/sand-col.jpg'; import snowCol from '../assets/snow-col.jpg'; import mudCol from '../assets/mud-col.jpg'; import holeEdge from '../assets/hole-wear-stages.jpg'; import plySection from '../assets/ply-section.jpg'; /* robert's plywood section (Dec 26 source; first used in the damage sandbox c0ad189) */
import puddle1Col from '../assets/puddle-1-col.jpg'; import puddle1H from '../assets/puddle-1-h.jpg';
export const PUDDLE = { 1: [puddle1Col, puddle1H] }; /* carved hollows by shape number: colour map, height map (tools/puddles.py makes them) */
export const SKY = { dawn, noon, dusk, rain, snow, sand };
export const PIC = { birchCol, birchBump, bronzeCol, bronzeBump, bronzeRough, scratchM, frostCol, frostBump, sandCol, snowCol, mudCol, walnutCol, walnutBump, holeEdge, plySection };
export function loadImage(url) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; }); }
