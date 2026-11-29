// Idle: one button that overrides the walk, shaped with the ordinary controls and kept apart from the walk.
// Usage: node walkbase/tests/ui-idle.mjs <chromium|webkit> <playwrightDir> [shotDir]
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [name, pwDir, shots] = process.argv.slice(2);
const pw = createRequire(path.join(pwDir, 'x.js'))('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const check = (label, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };
const browser = await pw[name].launch();
const errors = [];
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.addInitScript(() => { if (!localStorage.getItem('walkbase.layout')) localStorage.setItem('walkbase.layout', JSON.stringify({ resume: true, expandAll: true })); });
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(pathToFileURL(path.join(root, 'WalkBase.html')).href); await page.waitForFunction(() => window.__walkBase);
page.setDefaultTimeout(8000);
const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const q = (id) => page.locator(`[data-testid="${id}"]`);
const heads = () => ev(() => [...document.querySelectorAll('#panel-body h3')].map((h) => h.textContent.trim()));
const at = (f) => ev((fr) => { const w = window.__walkBase; w.setFrame(fr); w.paint?.(); w.render(); const z = w.S.last.pz; return { hip: z.pelvis[1], head: [...z.headC], r: z.sides.R.ankle[0], l: z.sides.L.ankle[0], sh: z.sides.R.shoulder ? z.sides.R.shoulder[1] : 0, hipZ: z.pelvis[2] }; }, f);
const frames = async (list) => { const out = []; for (const f of list) { await at(f); await wait(60); out.push(await at(f)); } return out; };
const walkState = () => ev(() => { const S = window.__walkBase.S; return JSON.stringify([S.p, S.motion, S.lanes, S.perfLen, S.preset]); });

await ev(() => { const w = window.__walkBase; w.pause(); w.setFigure('human'); w.setTab('Gait'); }); await wait(300);
check('there is an Idle button by the timeline, off, and no old Idle or Sitting menus', (await q('idle-toggle').count()) === 1 && (await q('idle-toggle').getAttribute('aria-pressed')) === 'false' && !(await heads()).some((h) => /sitting|fidgets|breathing, weight|arms are held/i.test(h)), await heads());
check('walking: the Idle settings are not shown', !(await heads()).includes('Idle') && (await q('num-idleBreath').count()) === 0);
const walkBefore = await walkState();
const w0 = await frames([0, 6]);
check('walking, the feet move', Math.abs(w0[0].r - w0[1].r) > 0.05, w0);

await q('idle-toggle').click(); await wait(400);
const hs = await heads();
check('Idle on: the button is pressed, the Idle settings and a way back appear, the walk-only groups and pads go', (await q('idle-toggle').getAttribute('aria-pressed')) === 'true' && hs.includes('Idle') && hs.includes('Idle is on') && !hs.some((h) => ['Stride', 'Feet', 'Terrain', 'Bounce and weight', 'Mood', 'Pads'].includes(h)), hs);
const i = await frames([0, 20, 44, 68, 95]);
check('idling, the feet stay where they are', i.every((s) => Math.abs(s.r - i[0].r) < 0.03 && Math.abs(s.l - i[0].l) < 0.03), i.map((s) => [+s.r.toFixed(3), +s.l.toFixed(3)]));
const spread = (k) => Math.max(...i.map(k)) - Math.min(...i.map(k));
check('and it moves: the head turns and the hips shift', spread((s) => s.head[2]) > 0.015 && spread((s) => s.hipZ) > 0.01, [spread((s) => s.head[2]), spread((s) => s.hipZ)]);
const cyc = await ev(() => window.__walkBase.S.p.cycleFrames);
check('the idle is a four second loop to start with', cyc === 96, cyc);
if (shots) await page.screenshot({ path: path.join(shots, `wb-idle-${name}.png`) });
// its own settings: breathing and weight off, the figure is still; the ordinary controls shape it
const set = async (id, v) => { await page.locator(`[data-testid="num-${id}"]`).fill(String(v)); await page.locator(`[data-testid="num-${id}"]`).press('Enter'); await wait(150); };
for (const id of ['idleBreath', 'idleShift', 'idleLook', 'idleSway']) await set(id, 0);
const still = await frames([0, 20, 44, 68]);
check('with Breathing, Weight shift, Looking about and Sway at 0 it stands stock still', still.every((s) => Math.abs(s.head[0] - still[0].head[0]) < 1e-3 && Math.abs(s.head[2] - still[0].head[2]) < 1e-3 && Math.abs(s.hip - still[0].hip) < 1e-3), still.map((s) => s.head));
await set('lean', 20); const leant = await frames([0]);
check('an ordinary control (forward lean) shapes the idle', leant[0].head[0] - still[0].head[0] > 0.1, [still[0].head[0], leant[0].head[0]]);
await set('idleLook', 1);

await q('idle-back').click(); await wait(400);
check('Back to the walk puts the walk back exactly as it was', (await walkState()) === walkBefore && (await q('idle-toggle').getAttribute('aria-pressed')) === 'false' && !(await heads()).includes('Idle'));
await q('idle-toggle').click(); await wait(400);
const kept = await ev(() => ({ lean: window.__walkBase.S.p.lean, breath: window.__walkBase.S.p.idleBreath, look: window.__walkBase.S.p.idleLook }));
check('turning Idle on again finds the idle as it was shaped', kept.lean === 20 && kept.breath === 0 && kept.look === 1, kept);
await page.reload(); await page.waitForFunction(() => window.__walkBase); await wait(600);
const re = await ev(() => { const S = window.__walkBase.S; return { on: S.idleOn, lean: S.p.lean, walk: Boolean(S.walkSet) }; });
check('it is saved: after a reload Idle is still on, with its settings and the walk behind it', re.on === true && re.lean === 20 && re.walk, re);
await q('idle-toggle').click(); await wait(300);
check('and the walk still comes back as it was', (await walkState()) === walkBefore, await ev(() => window.__walkBase.S.p.lean));

// other figures
await q('idle-toggle').click(); await wait(300); await ev(() => window.__walkBase.setFigure('dog')); await wait(500);
check('changing figure leaves Idle; on an animal the button is off', await ev(() => !window.__walkBase.S.idleOn) && (await q('idle-toggle').isDisabled()));
await ev(() => window.__walkBase.setFigure('human')); await wait(500);
await q('idle-toggle').click(); await wait(300);
check('and the person has its idle again', (await ev(() => window.__walkBase.S.p.lean)) === 20);
await q('idle-toggle').click(); await wait(300);

// the Sit down movement in the Auto tab stops the walk
await ev(() => { const w = window.__walkBase; w.S.lanes = {}; w.S.perfLen = 0; w.S.ver++; w.setFrame(24); const c = w.clipsForFigure('human').find((x) => x.id === 'sit'); w.addClip(c, 24, c.frames, 1); }); await wait(400);
const s = await frames([100, 106, 112]);
check('Sit down while walking: seated, the feet do not keep stepping', s.every((x) => Math.abs(x.r - s[0].r) < 0.01 && Math.abs(x.l - s[0].l) < 0.01) && s[0].hip < 0.7, s.map((x) => [x.r, x.l, x.hip]));
check('no page errors', errors.length === 0, errors.slice(0, 3));
await browser.close();
process.exit(fails ? 1 : 0);
