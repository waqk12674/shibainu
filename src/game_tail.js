const SND_SRC = __SND__;
// ================= 言語（日本語／English） =================
// 決め方：?lang= → /en/（Worker が <html lang="en"> にする）→ 開始画面の「言語」で選んで保存した言語 → navigator.language。
// <html lang>・title は書き換えず、<html data-ui-lang> で文言だけ切り替える（共通ルール「言語」）。選び直しても読み直さない（applyLang）
let LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'ja' || q === 'en') return q;
  if (document.documentElement.lang === 'en') return 'en';
  try { const v = localStorage.getItem('shiba_lang'); if (v === 'ja' || v === 'en') return v; } catch (e) {}
  return /^ja/i.test(navigator.language || 'ja') ? 'ja' : 'en';
})();
document.documentElement.dataset.uiLang = LANG;
const STR = {
  ja: { tut: '毛をつまんで、そっと引っぱってみよう', empty: 'もう抜ける毛がない', yelp: 'キャン…', thin: 'そこはもう毛が薄い…', big: 'ごっそり！',
    plus: b => `＋${b}秒`, gain: d => `＋${d}cm`, hudDia: d => `毛玉サイズ ${d}cm`, hudTime: t => `残り ${t}秒`, gau: 'ガウッ！', timeup: 'そこまで！', start: 'はじめる',
    rDia: d => `直径 ${d}cm`, rHiki: h => `柴犬 ${h}匹分の毛玉`, rTtl: t => `称号「${t}」`,
    titles: ['初めての毛づくろい', '毛づくろい見習い', '一般的な毛づくろい', '慣れてきた毛づくろい', 'プロの毛づくろい', '伝説の毛づくろい'],
    share: (d, h) => `「柴犬（換毛期）」で 直径${d}cm（柴犬${h}匹分）の毛玉ができた！ #柴犬換毛期 #WAQK`,
    best: (d, h) => `この端末の最高：毛玉 直径 ${d}cm（柴犬${h}匹分）`,
    shot: '今回の毛玉と柴犬', ng: 'その名前は登録できません', needName: '名前を入れてください', tooFast: '少し待ってから登録してください', netErr: 'つながりませんでした。もう一度試してください', done: '登録しました', noData: 'まだ記録がありません' },
  en: { tut: 'Pinch some fur and pull gently', empty: 'No fur left here', yelp: 'Yelp!', thin: "That spot's getting thin…", big: 'Big tuft!',
    plus: b => `+${b}s`, gain: d => `+${d}cm`, hudDia: d => `Fur ball ${d}cm`, hudTime: t => `Time ${t}s`, gau: 'WOOF!', timeup: "Time's up!", start: 'Start',
    rDia: d => `${d} cm across`, rHiki: h => `${h} shibas' worth of fur`, rTtl: t => `Title: “${t}”`,
    titles: ['First-time Groomer', 'Groomer in Training', 'Everyday Groomer', 'Seasoned Groomer', 'Pro Groomer', 'Legendary Groomer'],
    share: (d, h) => `I made a ${d}cm fur ball (${h} shibas' worth) in "Shedding Shiba"! #WAQK`,
    best: (d, h) => `Best on this device: ${d}cm fur ball (${h} shibas)`,
    shot: 'Your fur ball and the shiba', ng: "That name can't be used.", needName: 'Enter a name', tooFast: 'Please wait a moment and try again', netErr: "Couldn't connect. Please try again.", done: 'Submitted!', noData: 'No records yet' },
};
let TX = STR[LANG];
const setPh = () => { for (const el of document.querySelectorAll('[data-ph-en]')) { if (el.dataset.phJa == null) el.dataset.phJa = el.placeholder; el.placeholder = LANG === 'en' ? el.dataset.phEn : el.dataset.phJa; } };
setPh();
// 開始画面の「言語」ダイアログで選んだとき：画面の文字だけ切り替え、shiba_lang に残す（読み直さない。2026-12-13 運営者決定）
const applyLang = l => {
  LANG = l; TX = STR[l]; document.documentElement.dataset.uiLang = l; setPh();
  try { localStorage.setItem('shiba_lang', l); } catch (e) {}
  startTexts();
};
// ================= 計測（GTM の dataLayer。共通ルール「計測」） =================
window.dataLayer = window.dataLayer || [];
const ga = (event, p) => { try { window.dataLayer.push(Object.assign({ event, game_id: 'shibainu' }, p)); } catch (e) {} };
let gaStarted = false;
const gaStart = () => { if (!gaStarted) { gaStarted = true; ga('game_start'); } };   // 1プレイ1回。最初に毛をつまんだとき（何もせず終わったら結果で予備に送る）
// ================= ゲーム =================
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const G = { angerK: 0.8, decay: 0.10, irrit: 0.006, radius: 0.03, fluff: 20, slowSp: 400, moveK: 0.33, holdK: 0.1, time: 60, flEvery: 4.5, flLife: 8, flMax: 2, bonusU: 90, showMeter: false, noAnger: false };
// 引く速さ（画面の px/秒）→ 痛さの倍率。100px/秒で約0.55、300で約1.05、650で約1.9、1480以上で4
const spFactor = sp => Math.min(4, 0.3 + sp / G.slowSp);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const cv = $('c');

// ---- つかめる部位（体・頭・耳）
const PARTS = [{ p: body, parent: dog, name: 'body' }, { p: head, parent: headP, name: 'head' }, ...ears.map((eg, i) => ({ p: earParts[i], parent: eg, name: 'ear' }))];
for (const P_ of PARTS) {
  const g = P_.p.base.geometry, pos = g.attributes.position.array, nr = g.attributes.normal.array, L = g.attributes.aLen.array, q = new Float32Array(pos.length);
  for (let v = 0; v < pos.length / 3; v++) { const off = 0.004 + 0.011 * L[v]; for (let c = 0; c < 3; c++) q[v * 3 + c] = pos[v * 3 + c] + nr[v * 3 + c] * off; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(q, 3)); pg.setIndex(g.index); pg.computeBoundingSphere();
  P_.pick = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })); P_.pick.userData.part = P_; P_.parent.add(P_.pick);
}
// ---- しっぽを立てる（怒りのサイン）：体の面・層・毛に「しっぽらしさ」aTW を持たせ、体の材質だけ uTailW = 1
// ponytail: つかむ判定（pick）は動かさない。立てている間はしっぽの見た目とつかむ所が少しずれる（怒りかけで抜く場面は少ないため）
{
  const m = META.parts.body, vt = arr(m.vt);
  body.base.geometry.setAttribute('aTW', new THREE.BufferAttribute(Float32Array.from(vt, x => x / 255), 1));
  for (const [g, k] of [[body.ug, 'ut'], [body.gg, 'gt']]) {
    const w = arr(m[k]), N = g.userData.N, a = new Float32Array(N * PTS * 2);
    for (let s = 0; s < N; s++) a.fill(w[s] / 255, s * PTS * 2, (s + 1) * PTS * 2);
    g.setAttribute('aTW', new THREE.BufferAttribute(a, 1));
  }
  const geos = new Set([body.base.geometry, body.ug, body.gg]);
  for (const ms of dog.children) if (ms.isMesh && geos.has(ms.geometry) && ms.material.isShaderMaterial) {
    if (ms.material.uniforms === U) { const o = ms.material; ms.material = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { uTailW: { value: 1 } }), vertexShader: o.vertexShader, fragmentShader: o.fragmentShader, transparent: o.transparent, depthWrite: o.depthWrite, side: o.side }); }
    else ms.material.uniforms.uTailW = { value: 1 };
  }
}
let totalUnits = 0;
for (const P_ of PARTS) totalUnits += P_.p.ug.userData.N + 0.3 * P_.p.gg.userData.N;

// ---- 引いている房（抜く毛をそのまま引っぱって見せる）
let pull = null;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
// 変えた範囲だけ GPU に送る（r128 の updateRange。送ったあと three が count を -1 に戻す。同じコマで何度か変えたら範囲をまとめる）
function markRange(a, lo, hi) {
  const r = a.updateRange;
  if (r.count >= 0) { const e = Math.max(r.offset + r.count, hi); r.offset = Math.min(r.offset, lo); r.count = e - r.offset; } else { r.offset = lo; r.count = hi - lo; }
  a.needsUpdate = true;
}
function setAlive(geo, list, val) {
  if (!list.length) return;
  const at = geo.attributes.aAlive, a = at.array; let lo = Infinity, hi = -1;
  for (const s of list) { a.fill(val, s * PTS * 2, (s + 1) * PTS * 2); if (s < lo) lo = s; if (s > hi) hi = s; }
  markRange(at, lo * PTS * 2, (hi + 1) * PTS * 2);
}
function pointerWorld(cx, cy, depthPoint) {
  ndc.set(cx / cv.clientWidth * 2 - 1, -(cy / cv.clientHeight) * 2 + 1);
  const p = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera), dir = p.sub(camera.position).normalize();
  const n = camera.getWorldDirection(new THREE.Vector3()), d = n.dot(depthPoint.clone().sub(camera.position)) / n.dot(dir);
  return camera.position.clone().addScaledVector(dir, d);
}
function toScreen(v) { const p = v.clone().project(camera); return { x: (p.x + 1) * cv.clientWidth / 2, y: (1 - p.y) * cv.clientHeight / 2 }; }
function pick(e) {
  ndc.set(e.clientX / cv.clientWidth * 2 - 1, -(e.clientY / cv.clientHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(PARTS.map(p => p.pick))[0]; return h;
}
function gather(geo, center, R, prob, list, info, cap = 700) {
  const pos = geo.userData.pos, N = geo.userData.N, alive = geo.attributes.aAlive.array, sens = geo.userData.sens, loose = geo.userData.loose;
  for (let s = 0; s < N; s++) {
    const b = s * PTS * 3, dx = pos[b] - center.x, dy = pos[b + 1] - center.y, dz = pos[b + 2] - center.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > R * R * 2.2) continue;
    const w = Math.exp(-d2 / (R * R) * 1.0);
    info.tot = (info.tot || 0) + w; if (alive[s * PTS * 2] === 0) continue; info.al = (info.al || 0) + w;
    if (Math.random() > w * prob) continue;
    list.push(s); info.sens += sens ? sens[s] / 255 * 3 : 1; info.loose += loose ? loose[s] / 255 : 0; info.n++;
    if (list.length > cap) return;
  }
}
// ---- ピンチでズーム（スマホ）。2本目の指が触れたら抜くのをやめ、指を全部離すまで抜けない
const touches = new Map(); let pinch = null, orbit = null;
document.addEventListener('gesturechange', e => e.preventDefault());   // iPhone の Safari でページごと拡大しない
const tDist = () => { const [a, b] = touches.values(); return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
cv.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });   // タッチは押した要素に自動で捕まる
  if (touches.size === 2 && state === 'play') { if (pull) endPull({ pointerId: pull.id }); orbit = null; pinch = { d0: tDist(), z0: zoomU }; }
});
cv.addEventListener('pointermove', e => {
  const t = touches.get(e.pointerId); if (!t) return;
  t.x = e.clientX; t.y = e.clientY;
  if (pinch && touches.size >= 2) zoomU = Math.max(0.45, Math.min(1.2, pinch.z0 * pinch.d0 / tDist()));
});
const endTouch = e => { touches.delete(e.pointerId); if (touches.size === 0) pinch = null; };
cv.addEventListener('pointerup', endTouch); cv.addEventListener('pointercancel', endTouch);
cv.addEventListener('pointerdown', e => {
  if (state !== 'play' || pull || pinch || touches.size > 1) return;
  const h = pick(e), fs = floaterAt(e.clientX, e.clientY);
  if (!h && !fs) { orbit = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (er) {} return; }   // 柴犬以外を押したら、ドラッグで回す
  const P_ = fs ? fs.P : h.object.userData.part, local = fs ? fs.c.clone() : P_.parent.worldToLocal(h.point.clone());
  // 毛の根元へ寄せる（つかんだ点から面へ）。浮き毛は、浮いた先を押しても根元ごとつかむ
  const flo = fs || (P_.name === 'body' ? floaters.find(f => !f.grab && f.c.distanceTo(local) < f.r * 1.3) : null);
  if (flo) { flo.grab = true; flo.tuft.mesh.visible = false; setAlive(P_.p.ug, flo.uL, 255); setAlive(P_.p.gg, flo.gL, 255); local.copy(flo.c); }
  const R = flo ? flo.r : G.radius * (P_.name === 'ear' ? 0.5 : P_.name === 'head' ? 0.7 : 1);
  const ui = { sens: 0, loose: 0, n: 0 }, gi = { sens: 0, loose: 0, n: 0 };
  const uL = [], gL = [];
  gather(P_.p.ug, local, R, 1.0, uL, ui, flo ? 3000 : 700);
  gather(P_.p.gg, local, R, flo ? 0.6 : 0.35, gL, gi, flo ? 3000 : 700);
  const n = ui.n + gi.n;
  // 部位（顔・耳は痛い）と、まわりの毛の残り具合（薄いほど痛い）で敏感さが上がる
  const left = Math.min(1, ((ui.al || 0) + (gi.al || 0)) / Math.max(1e-6, (ui.tot || 0) + (gi.tot || 0)));
  const partK = P_.name === 'ear' ? 1.8 : P_.name === 'head' ? 1.5 : 1;
  const sens = (n ? (ui.sens + gi.sens) / n : 1.5) * partK * (1 + 2.5 * Math.pow(1 - left, 1.5)) * (flo ? 0.5 : 1);
  const tight = flo ? 0.05 : ui.n > 8 ? 1 - ui.loose / ui.n : 0.85;   // 浮き毛はするっと抜ける
  // 引く房をつくる
  const tuft = makeTuft(P_, uL, gL);
  pull = { id: e.pointerId, P: P_, local, uL, gL, n, sens, tight, left, tuft, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, sp: 0, req: 30 + 105 * Math.pow(tight, 1.3), floater: flo };
  setAlive(P_.p.ug, uL, 0); setAlive(P_.p.gg, gL, 0); gaStart();
  cv.setPointerCapture(e.pointerId); idleT = 0; audioInit();
});
cv.addEventListener('pointermove', e => {
  if (pull && e.pointerId === pull.id) { pull.x = e.clientX; pull.y = e.clientY; }
  if (orbit && e.pointerId === orbit.id && !pinch) {   // つかんだ床ごと回す向き。画面の幅いっぱいで約半周
    az += (e.clientX - orbit.x) * Math.PI / cv.clientWidth; el = Math.max(0.15, Math.min(1.1, el + (e.clientY - orbit.y) * 1.6 / cv.clientHeight));
    orbit.x = e.clientX; orbit.y = e.clientY;
  }
});
const endPull = e => {
  if (!pull || e.pointerId !== pull.id) return;
  setAlive(pull.P.p.ug, pull.uL, 255); setAlive(pull.P.p.gg, pull.gL, 255);   // 抜けなかった毛は元に戻る
  const fl = pull.floater; if (fl) { fl.grab = false; fl.tuft.mesh.visible = true; setAlive(pull.P.p.ug, fl.uL, 0); setAlive(pull.P.p.gg, fl.gL, 0); }
  pull.P.parent.remove(pull.tuft.mesh); pull.tuft.mesh.geometry.dispose(); pull.tuft.mesh.material.dispose(); pull = null; handLeave();
};
cv.addEventListener('pointerup', endPull); cv.addEventListener('pointercancel', endPull);
const endOrbit = e => { if (orbit && e.pointerId === orbit.id) orbit = null; };
cv.addEventListener('pointerup', endOrbit); cv.addEventListener('pointercancel', endOrbit);

const tuftU = Object.assign({}, U, { uW0: { value: P.w0 * 5 }, uSun: { value: 0.7 }, uSpec: { value: 0.3 }, uOpac: { value: 0.85 } });
// 引いている房と浮き毛の曲がり方は、頂点シェーダーで毎コマ計算する。JS はつまむ所（uPinch）と伸び（uB）を渡すだけ（2026-12-01 軽量化。式は tuftPoints と同じ）
// 頂点ごとに、毛の根元・先・先のずらし・隣の点（元の位置と t）を持たせ、曲げた2点の差を毛の向きにする（前は JS で毎コマ全頂点を書き直していた）
const vsRep = (s, a, b) => { if (!s.includes(a)) throw new Error('tuftVS: ' + a.slice(0, 40)); return s.replace(a, b); };
const tuftVS = [
  ['void main(){\n  float side = sign(aTS);', `attribute vec3 aRoot, aEnd, aOff; attribute vec4 aNb; uniform vec3 uPinch; uniform float uB, uSpr;
vec3 tbend(vec3 o, float t, vec3 p){ vec3 c = aRoot + (aEnd - aRoot) * 0.5; float u = 1.0 - t; vec3 q = u * u * aRoot + 2.0 * t * u * c + t * t * p; return o + (q - o) * (uB * min(1.0, t * 2.5)); }
void main(){
  float side = sign(aTS); float t0 = abs(aTS) - 0.002; vec3 tP = uPinch + aOff * uSpr, dP = tbend(position, t0, tP), dN = tbend(aNb.xyz, aNb.w, tP), dT = aNb.w > t0 ? dN - dP : dP - dN;`],
  ['ttan(aTan.xyz)', 'ttan(dT)'],
  ['vLP = position; vec4 wp = modelMatrix * vec4(tpos(position) + adisp(position), 1.0);', 'vLP = dP; vec4 wp = modelMatrix * vec4(tpos(dP) + adisp(dP), 1.0);'],
].reduce((s, [a, b]) => vsRep(s, a, b), VS);
const flyMat = new THREE.ShaderMaterial({ uniforms: tuftU, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });   // 抜けて毛玉へ飛んでいく房（形は JS で書く）
function makeTuft(P_, uL, gL, creamAll, offK = 1) {
  // 見た目は1本を4本に増やして、つまんだ束らしく見せる（量の計算は元の本数）
  const src = [...uL.map(s => [P_.p.ug, s, 1]), ...gL.map(s => [P_.p.gg, s, 0])], K = 4;
  const N = src.length * K, pos = new Float32Array(N * PTS * 3), cream = new Uint8Array(N), typ = new Uint8Array(N);
  let i = 0;
  for (const [g, s, t] of src) {
    const o = g.userData.pos.subarray(s * PTS * 3, (s + 1) * PTS * 3), cr = g.userData.cream ? g.userData.cream[s] : 0;
    for (let k = 0; k < K; k++, i++) {
      const jx = k ? (Math.random() - 0.5) * 0.008 : 0, jy = k ? (Math.random() - 0.5) * 0.008 : 0, jz = k ? (Math.random() - 0.5) * 0.008 : 0, ls = k ? 0.8 + Math.random() * 0.35 : 1;
      for (let p = 0; p < PTS; p++) { const b = i * PTS * 3 + p * 3; for (let c = 0; c < 3; c++) pos[b + c] = o[c] + (o[p * 3 + c] - o[c]) * ls + (c === 0 ? jx : c === 1 ? jy : jz); }
      cream[i] = creamAll == null ? cr : creamAll; typ[i] = t;
    }
  }
  const geo = ribbon(pos, N, 1, cream, null, null);
  const rt = geo.attributes.aRT.array; for (let s = 0; s < N; s++) if (!typ[s]) for (let v = s * PTS * 2; v < (s + 1) * PTS * 2; v++) rt[v] -= 2;
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, tuftU, { uPinch: { value: new THREE.Vector3() }, uB: { value: 0 }, uSpr: { value: 1 } }), vertexShader: tuftVS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 13; mesh.frustumCulled = false; P_.parent.add(mesh);
  const off = new Float32Array(N * 3); for (let j = 0; j < N * 3; j++) off[j] = (Math.random() - 0.5) * 0.014;
  if (offK !== 1) for (let j = 0; j < N * 3; j++) off[j] *= offK;   // 浮き毛は先をふわっと広げる
  // シェーダーで曲げるための頂点ごとの値（根元・先・ずらし・隣の点）と、先の平均（つまむ所の計算用）
  const nv = N * PTS * 2, aRoot = new Float32Array(nv * 3), aEnd = new Float32Array(nv * 3), aOff = new Float32Array(nv * 3), aNb = new Float32Array(nv * 4), endM = new THREE.Vector3(), offM = new THREE.Vector3();
  for (let s = 0; s < N; s++) {
    const r0 = s * PTS * 3, e0 = r0 + (PTS - 1) * 3, o0 = s * 3;
    endM.x += pos[e0]; endM.y += pos[e0 + 1]; endM.z += pos[e0 + 2]; offM.x += off[o0]; offM.y += off[o0 + 1]; offM.z += off[o0 + 2];
    for (let i = 0; i < PTS; i++) {
      const j = i < PTS - 1 ? i + 1 : i - 1, nb = r0 + j * 3;
      for (let sd = 0; sd < 2; sd++) {
        const v = (s * PTS + i) * 2 + sd;
        for (let c = 0; c < 3; c++) { aRoot[v * 3 + c] = pos[r0 + c]; aEnd[v * 3 + c] = pos[e0 + c]; aOff[v * 3 + c] = off[o0 + c]; aNb[v * 4 + c] = pos[nb + c]; }
        aNb[v * 4 + 3] = j / (PTS - 1);
      }
    }
  }
  geo.setAttribute('aRoot', new THREE.BufferAttribute(aRoot, 3)); geo.setAttribute('aEnd', new THREE.BufferAttribute(aEnd, 3)); geo.setAttribute('aOff', new THREE.BufferAttribute(aOff, 3)); geo.setAttribute('aNb', new THREE.BufferAttribute(aNb, 4));
  if (N) { endM.divideScalar(N); offM.divideScalar(N); }
  return { mesh, orig: pos, N, off, endM, offM, pinV: new THREE.Vector3(), b: 0 };
}

// ---- つまむ指（抜いている間だけ、毛の束の先に親指と人差し指を出す。2026-11-23 運営者）
function capsuleGeo(r, L) {   // 根元の丸い先が y=0、反対の先が y=L のカプセル（r128 には CapsuleGeometry がない）
  const pts = [];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r, r + Math.sin(a) * r)); }
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r, L - r + Math.sin(a) * r)); }
  return new THREE.LatheGeometry(pts, 16);
}
// 指だけを出す。付け根の方は指先からの距離でぼかして消す（いきなり切れて見えないように。2026-11-23 運営者）
function fingerMat(col, tipU) {
  return new THREE.ShaderMaterial({ uniforms: { uTip: tipU, uVis: hand0.vis, uFade: hand0.fade, uCol: { value: new THREE.Color(col) }, uL: U.uL, uF: U.uF }, transparent: true, depthWrite: true,
    vertexShader: `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uTip, uCol, uL, uF; uniform float uVis; uniform vec2 uFade; varying vec3 vN, vW; void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
      float l = (0.92 + 0.2 * max(dot(N, normalize(uL)), 0.0) + 0.18 * max(dot(N, normalize(uF)), 0.0)) * (0.78 + 0.22 * max(dot(N, V), 0.0));
      vec3 c = uCol * l;
      float a = (1.0 - smoothstep(uFade.x, uFade.y, distance(vW, uTip))) * uVis;
      if (a < 0.01) discard; gl_FragColor = vec4(c, a); }` });
}
const hand0 = { vis: { value: 0 }, fade: { value: new THREE.Vector2(0.03, 0.07) } };
const HS = 1.6;   // 指の大きさ（1 = 本物の指くらい）
// [半径, 長さ, 指先側から見た曲がり（A 軸からの角度）]。親指は -S 側、人差し指は +S 側
const FING = { th: [[0.0095, 0.030, 0.22], [0.0105, 0.036, 0.4], [0.012, 0.05, 0.55]], ix: [[0.0085, 0.024, 0.1], [0.009, 0.027, 0.26], [0.0095, 0.055, 0.4]] };
const hand = { g: new THREE.Group(), segs: {}, nails: {}, tips: {}, open: 1, vis: 0, on: false, G: new THREE.Vector3(), A: new THREE.Vector3(0, 1, 0), S: new THREE.Vector3(1, 0, 0) };
hand0.fade.value.multiplyScalar(HS);
for (const k of ['th', 'ix']) {
  hand.tips[k] = { value: new THREE.Vector3() }; const handMat = fingerMat(0xf2b894, hand.tips[k]), nailMat = fingerMat(0xf6d3c6, hand.tips[k]);
  hand.segs[k] = FING[k].map(([r, L]) => { const m = new THREE.Mesh(capsuleGeo(r * HS, L * HS), handMat); m.renderOrder = 60; hand.g.add(m); return m; });
  const n = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), nailMat); n.scale.set(FING[k][0][0] * HS * 0.6, FING[k][0][1] * HS * 0.22, FING[k][0][0] * HS * 0.25); n.renderOrder = 61; hand.g.add(n); hand.nails[k] = n;
}
hand.g.visible = false; scene.add(hand.g);
const _Y = new THREE.Vector3(0, 1, 0);
function handGrip(G, sx, sy) {   // 引いている間、毎コマ呼ぶ：つまむ所と、指の向き（画面で引いた方向から指が伸びてくる。2026-11-23 運営者）
  const toCam = camera.position.clone().sub(G).normalize();
  const cr = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), cu = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const l = Math.hypot(sx, sy), dx = l > 4 ? sx / l : 0, dy = l > 4 ? sy / l : 1;   // 引き始めは下（手前）から
  const A = cr.multiplyScalar(dx).addScaledVector(cu, -dy).multiplyScalar(0.8).addScaledVector(toCam, 0.6).normalize();   // 画面の下へ引けば手前の下から伸びる
  hand.G.copy(G);
  if (!hand.on) { hand.on = true; hand.open = 1; hand.A.copy(A); } else hand.A.lerp(A, 0.2).normalize();
  hand.S.crossVectors(toCam, hand.A).normalize();   // 2本の指は、引く向きと直角に並べる
}
function handLeave() { hand.on = false; }
function updateHand(dt) {
  hand.open += ((hand.on ? 0 : 1) - hand.open) * Math.min(1, dt * (hand.on ? 14 : 10));
  hand.vis += ((hand.on ? 1 : 0) - hand.vis) * Math.min(1, dt * (hand.on ? 18 : 7));
  hand.g.visible = hand.vis > 0.02; if (!hand.g.visible) return;
  hand0.vis.value = Math.min(1, hand.vis * 1.3);
  const A = hand.A, S = hand.S, N = new THREE.Vector3().crossVectors(A, S);
  for (const k of ['th', 'ix']) {
    const sg = k === 'th' ? -1 : 1, r0 = FING[k][0][0] * HS;
    const p = hand.G.clone().addScaledVector(S, sg * (r0 * 0.95 + hand.open * 0.018));   // 指先の腹がつまむ所で合う。開くと離れる
    hand.tips[k].value.copy(p);
    FING[k].forEach(([r, L, ang], i) => {
      const a = ang + hand.open * 0.2, d = A.clone().multiplyScalar(Math.cos(a)).addScaledVector(S, sg * Math.sin(a)).addScaledVector(N, k === 'th' ? 0.15 : -0.1).normalize();
      const m = hand.segs[k][i]; m.position.copy(p).addScaledVector(d, -r * HS); m.quaternion.setFromUnitVectors(_Y, d);
      if (i === 0) { const n = hand.nails[k]; n.quaternion.copy(m.quaternion); n.position.copy(p).addScaledVector(d, L * HS * 0.3).addScaledVector(S, sg * r * HS * 0.75); n.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(_Y, 0)); }
      p.addScaledVector(d, L * HS - 2 * r * HS);
    });
  }
}
const _v = new THREE.Vector3();
function updateTuft(q, pinchL, stretch) {   // 房をつまむ所へ曲げる（曲げるのは頂点シェーダー。ここは uniform を渡すだけ）
  const T = q.tuft, u = T.mesh.material.uniforms, b = Math.min(1, stretch), spr = 1 - 0.5 * b;
  T.pinV.copy(pinchL); T.b = b; u.uPinch.value.copy(pinchL); u.uB.value = b; u.uSpr.value = spr;
  // 束の先（指でつまむ所）＝毛の先の点の平均。先の点（t = 1）は、元の先から「つまむ所＋ずらし」へ b だけ寄る
  T.tip = T.N ? T.endM.clone().multiplyScalar(1 - b).addScaledVector(pinchL, b).addScaledVector(T.offM, spr * b) : new THREE.Vector3();
}
function tuftPoints(T) {   // いまの房の形（親の座標で、毛ごとに PTS 点）。抜いた瞬間に1回だけ使う。式は tuftVS の tbend と同じ
  const O = T.orig, out = new Float32Array(T.N * PTS * 3), b = T.b, spr = 1 - 0.5 * b, pin = T.pinV;
  for (let s = 0; s < T.N; s++) {
    const r0 = s * PTS * 3, rx = O[r0], ry = O[r0 + 1], rz = O[r0 + 2];
    const px = pin.x + T.off[s * 3] * spr, py = pin.y + T.off[s * 3 + 1] * spr, pz = pin.z + T.off[s * 3 + 2] * spr;
    const ex = O[r0 + (PTS - 1) * 3], ey = O[r0 + (PTS - 1) * 3 + 1], ez = O[r0 + (PTS - 1) * 3 + 2];
    const cx = rx + (ex - rx) * 0.5, cy = ry + (ey - ry) * 0.5, cz = rz + (ez - rz) * 0.5;
    for (let i = 0; i < PTS; i++) {
      const t = i / (PTS - 1), k = r0 + i * 3;
      const qx = (1 - t) * (1 - t) * rx + 2 * t * (1 - t) * cx + t * t * px, qy = (1 - t) * (1 - t) * ry + 2 * t * (1 - t) * cy + t * t * py, qz = (1 - t) * (1 - t) * rz + 2 * t * (1 - t) * cz + t * t * pz;
      const w = b * Math.min(1, t * 2.5);
      out[k] = O[k] + (qx - O[k]) * w; out[k + 1] = O[k + 1] + (qy - O[k + 1]) * w; out[k + 2] = O[k + 2] + (qz - O[k + 2]) * w;
    }
  }
  return out;
}
function pullUpdate(dt) {
  if (!pull) return;
  const q = pull, mx = q.x - q.lx, my = q.y - q.ly, moved = Math.hypot(mx, my), inst = moved / Math.max(dt, 1e-3);
  q.sp += (inst - q.sp) * Math.min(1, dt * 15); q.lx = q.x; q.ly = q.y;
  const dx = q.x - q.x0, dy = q.y - q.y0, dist = Math.hypot(dx, dy), stretch = dist / q.req;
  // ゆっくり引くほど気づかれにくい：怒りは「指を動かした分 × 速さ」でたまる（時間ではない）。止めて引っぱったままだと少しずつ
  // 引く向き（毛の流れ）では痛さを変えない（わかりにくいため。2026-11-22 運営者）
  q.spF = spFactor(q.sp);
  const pain = q.sens * (0.1 + 0.9 * q.tight * q.tight);
  if (!G.noAnger) anger += pain * 0.16 * G.angerK * (G.moveK * (moved / q.req) * q.spF + G.holdK * dt * Math.min(1.2, stretch));
  const rootW = q.P.parent.localToWorld(q.local.clone());
  const pinchW = pointerWorld(q.x, q.y, rootW), pinchL = q.P.parent.worldToLocal(pinchW.clone());
  updateTuft(q, pinchL, Math.min(1, stretch * 1.15)); if (q.tuft.N) handGrip(q.P.parent.localToWorld(q.tuft.tip.clone()), dx, dy);
  if (dist >= q.req) pop(q, pinchW);
}
const flying = [];
function pop(q, pinchW) {
  const units = q.uL.length + 0.3 * q.gL.length, frac = units / totalUnits;
  if (!G.noAnger) { anger += (0.03 * q.sens * q.tight + 0.01) * G.angerK * Math.min(1.6, 0.5 + 0.5 * (q.spF || 1)); irrit += G.irrit * q.sens * G.angerK; }
  plucks++;
  // 地の毛（層）も薄くする
  const bg = q.P.p.base.geometry, bp = bg.attributes.position.array, bd = bg.attributes.aDens.array, R = G.radius * (q.P.name === 'head' ? 0.7 : 1);
  for (let v = 0; v < bd.length; v++) { const dx = bp[v * 3] - q.local.x, dy = bp[v * 3 + 1] - q.local.y, dz = bp[v * 3 + 2] - q.local.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < R * R * 2) bd[v] = Math.max(0.15, bd[v] - 0.55 * Math.exp(-d2 / (R * R) * 2)); }
  bg.attributes.aDens.needsUpdate = true;
  const mesh = q.tuft.mesh; mesh.updateMatrixWorld(); const geo = mesh.geometry;
  const N = q.tuft.N, from = new Float32Array(N * PTS * 3), loc = tuftPoints(q.tuft), v3 = new THREE.Vector3();
  for (let k = 0; k < N * PTS; k++) { v3.fromArray(loc, k * 3).applyMatrix4(mesh.matrixWorld); v3.toArray(from, k * 3); }
  scene.add(mesh); mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1);
  mesh.material.dispose(); mesh.material = flyMat;   // ここからは JS で形を書く（曲げる用の属性は着地で geometry ごと捨てる。消すと GPU の領域が残る）
  const addV = frac * G.fluff * META.vol * (q.floater ? 1.5 : 1), dia0 = Math.cbrt(3 * pileV / (4 * Math.PI)) * 200; pileV += addV;
  gainPop(Math.cbrt(3 * pileV / (4 * Math.PI)) * 200 - dia0, toScreen(pinchW), !!q.floater);   // 毛玉の直径が何cm増えたかを、抜いた所に出す（2026-11-24 運営者）
  const cs = clumpShape(from, N, addV);
  flying.push({ mesh, t: 0, from, to: cs.to, c: cs.c, rc: cs.rc, cur: new Float32Array(from.length), addV });
  for (let i = 0; i < 6 + Math.min(20, q.n / 15); i++) spawn({ kind: 'mote', p: pinchW.clone(), v: new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.02 + Math.random() * 0.05, (Math.random() - 0.5) * 0.08), age: 0, life: 2.5 + Math.random() * 2.5, size: 0.003 + Math.random() * 0.004, col: [1, 0.95, 0.85], a: 0.8 });
  pull = null; handLeave();
  if (q.n < 6) { sfx.empty(); flash(TX.empty); } else { sfx.pluck(frac > 0.002); }
  if (q.sens > 2.6) { flash(TX.yelp); sfx.yelp(); } else if (q.left < 0.45) flash(TX.thin);
  if (q.floater) {
    removeFloater(q.floater, false);
    const b = Math.max(0, Math.min(6, Math.round(units / G.bonusU) - 3));
    if (b) { timeLeft += b; bonusHold += b; sfx.bonus(); bonusFly(b, toScreen(pinchW)); }   // 時間はすぐ足し、表示は「＋○秒」が届いてから
    else flash(TX.big);   // ボーナスのときは「＋○秒」だけ（文字が重ならないように）
  }
}
// ---- 時間ボーナスの演出：抜いた所から「＋○秒」が左上の残り時間へ飛んでいき、届いたら残り時間が増える
let bonusHold = 0;
function gainPop(d, from, big) {   // 「＋1.2cm」：抜いた所から上へ浮かんで消える。浮き毛は大きく
  if (d < 0.05) return;
  const el = document.createElement('div'); el.className = 'gain' + (big ? ' gainBig' : ''); el.textContent = TX.gain(d.toFixed(1)); document.body.appendChild(el);
  el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
  el.animate([
    { transform: 'translate(-50%,-120%) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-190%) scale(1.1)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%,-260%) scale(1)', opacity: 1, offset: 0.7 },
    { transform: 'translate(-50%,-320%) scale(1)', opacity: 0 }
  ], { duration: 1300, easing: 'ease-out', fill: 'forwards' }).onfinish = () => el.remove();
}
function bonusFly(b, from) {
  const el = document.createElement('div'); el.className = 'bfly'; el.textContent = TX.plus(b); document.body.appendChild(el);
  const r = $('timer').getBoundingClientRect(), dx = r.right + 8 - from.x, dy = r.top + r.height / 2 - from.y;
  el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
  el.animate([
    { transform: 'translate(-50%,-50%) scale(.5)', opacity: 0 },
    { transform: 'translate(-50%,-110%) scale(1.35)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%,-110%) scale(1.2)', opacity: 1, offset: 0.45 },
    { transform: `translate(${dx}px,${dy}px) translate(0,-50%) scale(.75)`, opacity: 1 }
  ], { duration: 1100, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => {
    bonusHold = Math.max(0, bonusHold - b);
    $('timer').animate([{ transform: 'scale(1.45)', color: '#c4501d' }, { transform: 'scale(1)' }], { duration: 650, easing: 'ease-out' });
    el.animate([{ opacity: 1 }, { opacity: 0, transform: `translate(${dx}px,${dy - 24}px) translate(0,-50%) scale(.75)` }], { duration: 700, easing: 'ease-out' }).onfinish = () => el.remove();
  };
}
// ---- 浮き毛：白っぽく浮いた房がときどき出る。数秒で寝てしまう。大きい塊を抜くと時間がのびる
const floaters = []; let flT = 0;
function spawnFloater() {
  const P_ = PARTS[0], ug = P_.p.ug, gg = P_.p.gg, N = ug.userData.N, pos = ug.userData.pos, sens = ug.userData.sens, alive = ug.attributes.aAlive.array;
  for (let tries = 0; tries < 60; tries++) {
    const s = Math.floor(Math.random() * N), b = s * PTS * 3;
    if (sens[s] / 255 * 3 > 1.15 || alive[s * PTS * 2] === 0 || ug.userData.cream[s] > 90) continue;   // 背中・首・太ももの赤い毛の所だけ（痛くなく、白い房が目立つ所）
    const c = new THREE.Vector3(pos[b], pos[b + 1], pos[b + 2]);
    if (floaters.some(f => f.c.distanceTo(c) < f.r + 0.1)) continue;
    const r = 0.042 + Math.random() * 0.036, uL = [], gL = [], info = { sens: 0, loose: 0, n: 0 };
    gather(ug, c, r * 0.9, 0.8, uL, info, 3000); gather(gg, c, r * 0.9, 0.4, gL, info, 3000);
    if (uL.length < 30) continue;
    setAlive(ug, uL, 0); setAlive(gg, gL, 0);
    const n = new THREE.Vector3(pos[b + 3] - pos[b], pos[b + 4] - pos[b + 1], pos[b + 5] - pos[b + 2]).normalize().add(new THREE.Vector3(0, 0.6, 0)).normalize();
    const tuft = makeTuft(P_, uL, gL, 255, r / 0.009);   // 先をふわっと広げる
    floaters.push({ P: P_, c, r, n, uL, gL, tuft, age: 0, ph: Math.random() * 6.28, mt: 0, grab: false });
    return;
  }
}
// 画面で、浮き毛の根元から先までの線に指が近いか（体からはみ出た先を押したときも取れるように）
function floaterAt(x, y) {
  for (const f of floaters) {
    if (f.grab || !f.tip) continue;
    const bw = f.P.parent.localToWorld(f.c.clone()), bd = bw.distanceTo(camera.position);   // 体の裏側（見えない所）の浮き毛は取らない
    ray.set(camera.position, bw.clone().sub(camera.position).normalize());
    const hit = ray.intersectObjects(PARTS.map(p => p.pick))[0]; if (hit && hit.distance < bd - 0.05) continue;
    const a = toScreen(bw), b = toScreen(f.P.parent.localToWorld(f.tip.clone()));
    const vx = b.x - a.x, vy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1)));
    if (Math.hypot(x - a.x - vx * t, y - a.y - vy * t) < Math.max(28, Math.hypot(vx, vy) * 0.6)) return f;
  }
  return null;
}
function removeFloater(f, restore) {
  floaters.splice(floaters.indexOf(f), 1);
  f.P.parent.remove(f.tuft.mesh); f.tuft.mesh.geometry.dispose(); f.tuft.mesh.material.dispose();
  if (restore) { setAlive(f.P.p.ug, f.uL, 255); setAlive(f.P.p.gg, f.gL, 255); }
}
function updateFloaters(dt) {
  if (state === 'play') { flT -= dt; if (flT <= 0) { if (floaters.length < G.flMax) spawnFloater(); flT = G.flEvery * (0.7 + Math.random() * 0.6); } }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; if (f.grab) continue;
    f.age += dt;
    if (f.age >= G.flLife || state !== 'play') { removeFloater(f, true); continue; }
    const k = sm(0, 0.6, f.age) * sm(G.flLife, G.flLife - 0.9, f.age), w = Math.sin(tNow * 2.1 + f.ph) * 0.006;
    const tip = f.c.clone().addScaledVector(f.n, 0.035 + 0.45 * f.r).add(new THREE.Vector3(w, 0, w * 0.7));
    updateTuft(f, tip, 0.85 * k); f.tip = f.c.clone().lerp(tip, 0.85 * k);
    if ((f.mt -= dt) <= 0 && k > 0.5) { f.mt = 0.25; spawn({ kind: 'mote', p: f.P.parent.localToWorld(tip.clone()), v: new THREE.Vector3((Math.random() - 0.5) * 0.03, 0.02 + Math.random() * 0.03, (Math.random() - 0.5) * 0.03), age: 0, life: 1.6, size: 0.0035, col: [1, 0.97, 0.9], a: 0.8 }); }
  }
}
function setStrands(geo, pts, N) {
  const P3 = geo.attributes.position.array, TA = geo.attributes.aTan.array;
  for (let s = 0; s < N; s++) for (let i = 0; i < PTS; i++) {
    const k = (s * PTS + i) * 3, a = (s * PTS + Math.max(0, i - 1)) * 3, b = (s * PTS + Math.min(PTS - 1, i + 1)) * 3;
    let tx = pts[b] - pts[a], ty = pts[b + 1] - pts[a + 1], tz = pts[b + 2] - pts[a + 2]; const l = Math.hypot(tx, ty, tz) || 1;
    for (let sd = 0; sd < 2; sd++) { const v = (s * PTS + i) * 2 + sd; P3[v * 3] = pts[k]; P3[v * 3 + 1] = pts[k + 1]; P3[v * 3 + 2] = pts[k + 2]; TA[v * 4] = tx / l * 127; TA[v * 4 + 1] = ty / l * 127; TA[v * 4 + 2] = tz / l * 127; }
  }
  geo.attributes.position.needsUpdate = true; geo.attributes.aTan.needsUpdate = true;
}
// 抜いた房を、細く縮れた綿のような塊にして、毛の山（地面に座ったこんもりした形）に積む
function clumpShape(from, N, addV) {
  const R = Math.max(0.012, Math.cbrt(3 * pileV / (4 * Math.PI))), C = ballPos(R);
  const rc = Math.max(0.012, Math.cbrt(3 * addV / (4 * Math.PI)) * 0.85);
  // 毛玉は丸く：球の表面のどこか（床に埋まる真下は除く）に付けていく
  let u; do { u = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (u.lengthSq() > 1 || u.lengthSq() < 0.05 || u.y < -0.5 * Math.sqrt(u.lengthSq()));
  u.normalize(); const c = C.clone().addScaledVector(u, Math.max(0, R - rc * 0.45)); c.y = Math.max(rc * 0.6, c.y);
  const to = new Float32Array(from.length);
  for (let s = 0; s < N; s++) {
    const b = s * PTS * 3;
    let u; do { u = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (u.lengthSq() > 1 || u.lengthSq() < 0.1);
    u.normalize(); const p = c.clone().addScaledVector(u, rc * (0.75 + 0.5 * Math.random()));
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), seg = rc * (0.08 + 0.1 * Math.random());
    for (let i = 0; i < PTS; i++) {
      to[b + i * 3] = p.x; to[b + i * 3 + 1] = p.y; to[b + i * 3 + 2] = p.z;
      dir.x += (Math.random() - 0.5) * 2.2; dir.y += (Math.random() - 0.5) * 2.2; dir.z += (Math.random() - 0.5) * 2.2;   // よく縮れる
      const off = p.clone().sub(c), ol = off.length(); off.normalize();
      if (ol > rc * 1.5) dir.addScaledVector(off, -1.2); else if (ol < rc * 0.7) dir.addScaledVector(off, 1.2);
      dir.normalize(); p.addScaledVector(dir, seg); if (p.y < 0.003) p.y = 0.003;
    }
  }
  return { to, c, rc };
}
// 綿の塊：詰まった中身と、ふちが透けてやわらかい外側
const blobGeo = new THREE.IcosahedronGeometry(1, 3);
// 塊は InstancedMesh（中身・ふちの2つ）にまとめる。位置・大きさ・回転は instanceMatrix、模様の種は aSeed（2026-12-01 軽量化。前は塊ごとに Mesh と材質を作っていた）
const cottonVS = `attribute float aSeed; varying vec3 vN, vW, vP;
float hh(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float nz(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 q = position * 1.6 + aSeed; float d = (nz(q) - 0.5) * 0.45 + (nz(q * 2.7) - 0.5) * 0.3 + (nz(q * 6.0) - 0.5) * 0.15; vec3 p = position * (1.0 + d);
  mat4 mm = modelMatrix * instanceMatrix; vN = normalize(mat3(mm) * normal); vec4 w = mm * vec4(p, 1.0); vW = w.xyz; vP = p; gl_Position = projectionMatrix * viewMatrix * w; }`;
const cottonFS = `precision highp float; uniform vec3 uL, uF, uPileC; uniform float uPileR, uSoft, uFade; varying vec3 vN, vW, vP;
float hh(vec3 p){ p=fract(p*0.3183+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float nz(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.0) N = -N;
  float fib = nz(vW * 900.0) * 0.5 + nz(vW * vec3(2300.0, 700.0, 1900.0)) * 0.35 + nz(vW * 240.0) * 0.4;
  // 白と、ごくわずかに茶色い毛の2色。ゆるいノイズで混ぜて境を見せない（2026-11-23 運営者）
  float mx = smoothstep(0.2, 0.8, nz(vW * 16.0 + 3.0) * 0.55 + nz(vW * 48.0) * 0.3 + fib * 0.15);
  vec3 col = mix(vec3(0.97, 0.955, 0.93), vec3(0.90, 0.78, 0.64), mx * 0.8) * (0.9 + 0.14 * fib);
  vec3 out_ = normalize(vW - uPileC); float crev = smoothstep(-0.4, 0.6, dot(N, out_));
  float depth = smoothstep(0.35, 1.0, length(vW - uPileC) / max(uPileR, 0.01));
  float ao = mix(0.88, 1.0, crev * 0.3 + depth * 0.7) * mix(0.8, 1.0, smoothstep(0.0, 0.06, vW.y));
  float l = 0.86 + 0.16 * clamp(dot(N, uL) * 0.5 + 0.5, 0.0, 1.0) + 0.08 * clamp(dot(N, uF) * 0.5 + 0.5, 0.0, 1.0);   // 陰を弱くして、丸い塊の並びに見せない
  vec3 c = col * l * ao * 1.04;
  float a = 1.0;
  // 犬を隠すときは透かす（中身は点々に抜いて、並べ替えなしで透ける）
  if (uSoft < 0.5 && uFade < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;
  if (uSoft > 0.5) { float ed = abs(dot(N, V)); a = smoothstep(0.0, 0.9, ed) * smoothstep(0.25, 0.95, fib) * 0.9 * uFade; c *= 1.04; if (a < 0.02) discard; }
  gl_FragColor = vec4(c, a);
}`;
const pileU = { uPileC: { value: new THREE.Vector3() }, uPileR: { value: 0.05 }, uFade: { value: 1 } };
const cotMat = [0, 1].map(soft => new THREE.ShaderMaterial({ uniforms: Object.assign({ uSoft: { value: soft } }, pileU, U), vertexShader: cottonVS, fragmentShader: cottonFS, transparent: !!soft, depthWrite: !soft, side: THREE.FrontSide }));
blobGeo.computeBoundingSphere();
const cot = { n: 0, cap: 0, mesh: [null, null], p: [], seed: [], rad: [[], []], mat: [[], []], z: [] };   // mesh[0] 中身（不透明）、mesh[1] ふち（半透明・1.35倍）
function cotGrow() {
  const cap = Math.max(128, cot.cap * 2);
  for (let k = 0; k < 2; k++) {
    const old = cot.mesh[k]; if (old) { scene.remove(old); old.geometry.dispose(); old.dispose(); }
    const g = blobGeo.clone(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
    const m = new THREE.InstancedMesh(g, cotMat[k], cap); m.count = 0; m.visible = false; m.renderOrder = k ? 8 : 1; m.frustumCulled = false; m.userData.list = null; scene.add(m); cot.mesh[k] = m;
  }
  cot.cap = cap;
}
const _q = new THREE.Quaternion(), _eu = new THREE.Euler(), _m4 = new THREE.Matrix4(), _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sp = new THREE.Sphere(), _cz = new THREE.Vector3();
function cotPush(p, s, ry, seed) {
  if (cot.n >= cot.cap) cotGrow();
  const i = cot.n++; _q.setFromEuler(_eu.set(0, ry, 0));
  cot.p[i] = p; cot.seed[i] = seed;
  const r = Math.max(s.x, s.y, s.z) * blobGeo.boundingSphere.radius; cot.rad[0][i] = r; cot.rad[1][i] = r * 1.35;
  cot.mat[0][i] = _m4.compose(p, _q, s).elements.slice(); cot.mat[1][i] = _m4.compose(p, _q, s.clone().multiplyScalar(1.35)).elements.slice();
}
function addCotton(c, rc) {
  const seed = Math.random() * 50;
  for (let j = 0; j < 2; j++) {
    const o = j ? new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3 - 0.1, Math.random() - 0.5).multiplyScalar(rc * 0.8) : new THREE.Vector3(), sc = rc * (j ? 0.6 + Math.random() * 0.2 : 0.95);
    const p = c.clone().add(o), s = new THREE.Vector3(sc * (0.9 + 0.5 * Math.random()), sc * (0.75 + 0.3 * Math.random()), sc * (0.9 + 0.5 * Math.random()));
    cotPush(p, s, Math.random() * 6.28, seed + j * 7);
  }
}
// 描く前に毎回：画面に入る塊だけを、three が別々の Mesh を並べていたときと同じ順（中身は手前から、ふちは奥から）で詰める。並びが変わったときだけ送り直す
function cotSync(cam) {
  if (!cot.cap) return;
  cam.updateMatrixWorld(); _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
  for (let i = 0; i < cot.n; i++) cot.z[i] = _cz.copy(cot.p[i]).applyMatrix4(_pm).z;
  for (let k = 0; k < 2; k++) {
    const m = cot.mesh[k], list = [];
    for (let i = 0; i < cot.n; i++) { _sp.center.copy(cot.p[i]); _sp.radius = cot.rad[k][i]; if (_fr.intersectsSphere(_sp)) list.push(i); }
    list.sort(k ? (a, b) => cot.z[b] - cot.z[a] || a - b : (a, b) => cot.z[a] - cot.z[b] || a - b);
    const last = m.userData.list;
    if (!last || last.length !== list.length || list.some((v, j) => v !== last[j])) {
      const M = m.instanceMatrix, S = m.geometry.attributes.aSeed;
      list.forEach((b, j) => { M.array.set(cot.mat[k][b], j * 16); S.array[j] = cot.seed[b]; });
      if (list.length) { markRange(M, 0, list.length * 16); markRange(S, 0, list.length); }
      m.count = list.length; m.userData.list = list;
    }
    m.visible = pileVis && m.count > 0;
  }
}
function updateFlying(dt) {
  for (let i = flying.length - 1; i >= 0; i--) {
    const f = flying[i]; f.t += dt / 0.65; const t = Math.min(1, f.t), e = t * t * (3 - 2 * t), hop = Math.sin(t * Math.PI) * 0.1;
    for (let j = 0; j < f.cur.length; j++) f.cur[j] = f.from[j] + (f.to[j] - f.from[j]) * e + (j % 3 === 1 ? hop : 0);
    setStrands(f.mesh.geometry, f.cur, f.mesh.geometry.userData.N);
    if (t >= 1) {
      const g = f.mesh.geometry; setStrands(g, f.to, g.userData.N);
      const TA = g.attributes.aTan.array, RT = g.attributes.aRT.array;
      for (let s = 0; s < g.userData.N; s++) { const cr = Math.round((0.8 + Math.random() * 0.2) * 127); /* 毛玉のふちの毛も白寄りに */ for (let v = s * PTS * 2; v < (s + 1) * PTS * 2; v++) { TA[v * 4 + 3] = cr; RT[v] = 2 + (RT[v] % 1); } }
      g.attributes.aRT.needsUpdate = true;
      pileAdd(g); scene.remove(f.mesh); g.dispose(); addCotton(f.c, f.rc); flying.splice(i, 1); ballVolTarget += f.addV; sfx.puff(); }
  }
}
// ---- 毛玉に着いた房は、1つの大きなジオメトリに書き足す（何回抜いても描くのは1回。2026-12-01 軽量化。前は房ごとに Mesh が残っていた）
// 前も房はどれも原点にあり、three は作った順に描いていたので、書き足した順に描けば重なり方も同じ
const PILE_AT = [['position', 3, Float32Array, false], ['aTan', 4, Int8Array, true], ['aNrm', 4, Int8Array, true], ['aTS', 1, Float32Array, false], ['aRT', 1, Float32Array, false], ['aK', 1, Uint8Array, true], ['aAlive', 1, Uint8Array, true]];
const pileR = { mesh: null, nv: 0, ni: 0 };
function pileGeo(capS, old) {   // capS：毛の本数の上限。old があれば中身を写す
  const g = new THREE.BufferGeometry();
  for (const [k, n, A, norm] of PILE_AT) { const a = new A(capS * PTS * 2 * n); if (old) a.set(old.attributes[k].array.subarray(0, pileR.nv * n)); g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); }
  const ix = new Uint32Array(capS * (PTS - 1) * 6); if (old) ix.set(old.index.array.subarray(0, pileR.ni)); g.setIndex(new THREE.BufferAttribute(ix, 1));
  g.setDrawRange(0, pileR.ni); g.userData.capS = capS;
  return g;
}
function pileAdd(src) {
  const nv = src.attributes.position.count, ni = src.index.count;
  if (!pileR.mesh) { pileR.mesh = new THREE.Mesh(pileGeo(4096), pileMat); pileR.mesh.renderOrder = 9; pileR.mesh.frustumCulled = false; scene.add(pileR.mesh); }
  let g = pileR.mesh.geometry, grown = false;
  const needS = (pileR.nv + nv) / (PTS * 2);
  if (needS > g.userData.capS) { let c = g.userData.capS; while (c < needS) c *= 2; const ng = pileGeo(c, g); g.dispose(); pileR.mesh.geometry = g = ng; grown = true; }
  for (const [k, n] of PILE_AT) { const a = g.attributes[k]; a.array.set(src.attributes[k].array, pileR.nv * n); if (!grown) markRange(a, pileR.nv * n, (pileR.nv + nv) * n); }
  const ix = g.index, sa = src.index.array; for (let j = 0; j < ni; j++) ix.array[pileR.ni + j] = sa[j] + pileR.nv;
  if (!grown) markRange(ix, pileR.ni, pileR.ni + ni);
  pileR.nv += nv; pileR.ni += ni; g.setDrawRange(0, pileR.ni); pileR.mesh.visible = pileVis;
}

// ---- 毛玉：抜いた房をそのまま積み重ねてふくらませる
const pileMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { uW0: { value: P.w0 * 2.2 }, uSun: { value: 0.7 }, uSpec: { value: 0.1 }, uOpac: { value: 1.1 } }), vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
let pileVis = true, pileV = 0, ballVolShown = 0, ballVolTarget = 0, ballR = 0.006;
const ballShadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })); ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
function ballPos(r) { return new THREE.Vector3(-0.12 - r * 0.6, r, -0.42 - r * 1.9); }   // 大きくなるほど犬から離す（回したときに犬を隠さないように）
function updateBall(dt) {
  ballVolShown += (ballVolTarget - ballVolShown) * Math.min(1, dt * 6);
  ballR = Math.max(0.006, Math.cbrt(3 * ballVolShown / (4 * Math.PI)));
  const bp = ballPos(ballR); pileU.uPileC.value.copy(bp); pileU.uPileR.value = ballR * 1.15;
  ballShadow.position.set(bp.x, 0.005, bp.z); ballShadow.scale.set(ballR * 3, ballR * 3, 1); ballShadow.visible = ballVolShown > 1e-7;
}

// ---- 舞う毛の粒
const MAXP = 500, pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAXP * 3), pSize = new Float32Array(MAXP), pAlpha = new Float32Array(MAXP), pCol = new Float32Array(MAXP * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1)); pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlpha, 1)); pGeo.setAttribute('aCol', new THREE.BufferAttribute(pCol, 3));
const pMat = new THREE.ShaderMaterial({ uniforms: { uPxS: { value: 500 } }, transparent: true, depthWrite: false,
  vertexShader: `attribute float aSize, aAlpha; attribute vec3 aCol; uniform float uPxS; varying float vA; varying vec3 vC; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=max(1.0,aSize*uPxS/-mv.z); gl_Position=projectionMatrix*mv; vA=aAlpha; vC=aCol; }`,
  fragmentShader: `varying float vA; varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.05,length(d))*vA; if(a<0.01) discard; gl_FragColor=vec4(vC,a); }` });
const points = new THREE.Points(pGeo, pMat); points.frustumCulled = false; points.renderOrder = 50; scene.add(points);
const parts = [];
function spawn(o) { if (parts.length >= MAXP) parts.shift(); parts.push(o); }
for (let i = 0; i < 40; i++) spawn({ kind: 'dust', p: new THREE.Vector3((Math.random() - 0.5) * 1.6, Math.random() * 0.8, (Math.random() - 0.5) * 1.6), v: new THREE.Vector3(), life: 1e9, age: Math.random() * 10, size: 0.003 + Math.random() * 0.003, col: [1, 0.97, 0.9], a: 0.3 });
function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.age += dt;
    if (q.kind === 'dust') { q.p.x += Math.sin(q.age * 0.3 + i) * dt * 0.01; q.p.y += Math.sin(q.age * 0.21 + i * 2) * dt * 0.008; q.p.z += Math.cos(q.age * 0.27 + i) * dt * 0.01; }
    else { q.v.y += (0.006 - q.v.y) * dt; q.v.x += Math.sin(q.age * 2 + i) * dt * 0.02; q.p.addScaledVector(q.v, dt); if (q.age > q.life) { parts.splice(i, 1); continue; } }
  }
  pGeo.setDrawRange(0, parts.length);
  for (let i = 0; i < parts.length; i++) {
    const q = parts[i]; pPos[i * 3] = q.p.x; pPos[i * 3 + 1] = q.p.y; pPos[i * 3 + 2] = q.p.z; pSize[i] = q.size;
    let a = q.a; if (q.kind === 'mote') a *= Math.min(1, q.age * 3) * Math.max(0, 1 - q.age / q.life); else a *= 0.6 + 0.4 * Math.sin(q.age * 0.8 + i);
    pAlpha[i] = a; pCol[i * 3] = q.col[0]; pCol[i * 3 + 1] = q.col[1]; pCol[i * 3 + 2] = q.col[2];
  }
  for (const k of ['position', 'aSize', 'aAlpha', 'aCol']) pGeo.attributes[k].needsUpdate = true;
}

// ---- 音（すべて合成）
let AC = null, muted = LS.get('shiba_muted', false), growl = null, soundHold = false;
// リワード動画の間は音を止める（showReward。2026-12-02）。holdSound(false) で戻す（途中で閉じた・動画が出なかった・5秒の逃げ道で先へ進んだとき・begin）
function holdSound(on) { soundHold = on; if (AC) try { (on ? AC.suspend() : AC.resume()).catch(() => {}); } catch (e) {} }
function audioInit() {
  if (AC) { if (!soundHold) AC.resume(); return; }   // 動画の間（soundHold）は戻さない
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const master = AC.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(AC.destination); AC.master = master;
  const nb = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AC.noise = nb;
  const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 72;
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
  const g = AC.createGain(); g.gain.value = 0; const lfo = AC.createOscillator(); lfo.frequency.value = 11; const lg = AC.createGain(); lg.gain.value = 0;
  lfo.connect(lg); lg.connect(g.gain); o.connect(lp); lp.connect(g); g.connect(master); o.start(); lfo.start(); growl = { g, lg, o };
  for (const [k, b64] of Object.entries(SND_SRC)) {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
    AC.decodeAudioData(bin).then(buf => { SND[k] = buf; if (k === 'growl' || k === 'pant') startLoop(k); }).catch(() => {});
  }
}
const SND = {}, LOOP = {};
function startLoop(k) {
  const s = AC.createBufferSource(); s.buffer = SND[k]; s.loop = true; if (k === 'growl') { s.loopStart = 0.4; s.loopEnd = SND[k].duration; }
  const g = AC.createGain(); g.gain.value = 0; s.connect(g); g.connect(AC.master); s.start(0, k === 'growl' ? 0.4 : 0); LOOP[k] = g;
}
function playS(k, vol = 1, rate = 1) {
  if (!AC || !SND[k]) return false;
  const s = AC.createBufferSource(); s.buffer = SND[k]; s.playbackRate.value = rate; const g = AC.createGain(); g.gain.value = vol; s.connect(g); g.connect(AC.master); s.start(); return true;
}
function noiseHit(freq, q, dur, vol, type = 'bandpass', t0 = 0) {
  if (!AC) return; const t = AC.currentTime + t0, s = AC.createBufferSource(); s.buffer = AC.noise;
  const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = AC.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur * 0.3)); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(AC.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(f0, f1, dur, vol, type = 'sine', t0 = 0) {
  if (!AC) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(AC.master); o.start(t); o.stop(t + dur + 0.05);
}
// 息のような雑音：なだらかに立ち上がり、フィルターを f0→f1 へ動かす（毛がこすれて抜ける音）
function swish(t0, dur, vol, f0, f1, type, q, att) {
  if (!AC) return; const t = AC.currentTime + t0, s = AC.createBufferSource(); s.buffer = AC.noise;
  const f = AC.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(f); f.connect(g); g.connect(AC.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
const sfx = {
  // ファサッ：「ファ」はやわらかく立ち上がる息、「サッ」は高い音で短く切れる。細かいこすれを散らす
  pluck(big) {
    const v = big ? 1 : 0.7, r = 0.9 + Math.random() * 0.2;
    swish(0, 0.2, 0.2 * v, 1600 * r, 3800 * r, 'bandpass', 0.7, 0.08);
    swish(0.09, 0.15, 0.16 * v, 5200 * r, 7500 * r, 'highpass', 0.7, 0.025);
    for (let i = 0; i < 6; i++) noiseHit(3500 + Math.random() * 4000, 2.5, 0.025, 0.04 * v, 'bandpass', 0.02 + Math.random() * 0.17);
  },
  // 毛玉に着いたとき：小さくやわらかい「ふわっ」（急に立ち上がると打撃の音に聞こえる）
  puff() { swish(0, 0.3, 0.045, 2200, 1100, 'bandpass', 0.6, 0.08); },
  yelp() { playS('yelp', 0.9, 0.95 + Math.random() * 0.15); },
  bark() { if (playS('bark', 1.0)) return; noiseHit(700, 1.5, 0.22, 0.6); tone(420, 180, 0.2, 0.45, 'square'); tone(260, 120, 0.25, 0.3, 'sawtooth', 0.02); },
  empty() { tone(500, 420, 0.08, 0.08); },
  bonus() { tone(880, 1175, 0.18, 0.05); tone(1175, 1568, 0.22, 0.05, 'sine', 0.09); }
};

// ---- 状態
let state = 'title', endBy = 'gau', timeLeft = 0, anger = 0, irrit = 0, idleT = 0, plucks = 0, gauT = 0, tNow = 0, shake = 0, flashT = 0;
let az = -0.72, el = 0.48, zoom = 1, zoomU = 1, headYaw = 0, headPitch = 0;
function flash(t) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; flashT = 1.2; }

const keys = {}; addEventListener('keydown', e => { keys[e.key] = true; }); addEventListener('keyup', e => { keys[e.key] = false; });

function resize() {
  const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, P.dpr); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  U.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / (h * dpr);
  pMat.uniforms.uPxS.value = h * dpr * 0.5 * camera.projectionMatrix.elements[5];
}
addEventListener('resize', resize); resize(); new ResizeObserver(resize).observe(cv);   // 広告の余白で canvas が縮んだときも
const camD = { d: 2.4, tgt: new THREE.Vector3(0.1, 0.16, 0) };
function fitView(az, el, tanV, tanH, dogC) {   // dogC: 回す中心を犬にする（毛玉は距離だけに入れる）
  const ce = Math.cos(el), f = new THREE.Vector3(-ce * Math.cos(az), -Math.sin(el), -ce * Math.sin(az));
  const rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, f);
  const pts = [];
  for (const x of [-0.42, 0.52]) for (const y of [0, 0.42]) for (const z of [-0.16, 0.16]) pts.push(new THREE.Vector3(x, y, z));
  if (ballVolShown > 1e-6) { const bp = ballPos(ballR); for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) pts.push(bp.clone().add(new THREE.Vector3(dx, dy, dz).multiplyScalar(ballR * 1.15))); }
  const tgt = new THREE.Box3().setFromPoints(dogC ? pts.slice(0, 8) : pts).getCenter(new THREE.Vector3());
  let d = 0.5, dDog = 0.5;
  pts.forEach((p, i) => { const q = p.clone().sub(tgt), a = q.dot(rt), b = q.dot(up), c = q.dot(f), v = Math.max(Math.abs(a) / tanH - c, Math.abs(b) / tanV - c); d = Math.max(d, v); if (i < 8) dDog = Math.max(dDog, v); });
  // 遊ぶときは、毛玉を入れるために引きすぎない（縦長のスマホで犬が小さくなりすぎるため。毛玉ははみ出してよい）
  if (dogC) d = Math.min(d, dDog * 1.4);
  return { tgt, d, ce };
}
function camUpdate(dt) {
  // 犬と毛玉が画面に収まる距離を、いまの向きで求める
  const tv = Math.tan(camera.fov * Math.PI / 360), { tgt, d, ce } = fitView(az, el, tv * 0.78, tv * camera.aspect * 0.9, true);
  zoom += ((pull ? 0.92 : 1) * zoomU - zoom) * Math.min(1, dt * (pinch ? 15 : 4));   // ピンチ中は指に付いてくる
  camD.d += (d - camD.d) * Math.min(1, dt * 3); camD.tgt.lerp(tgt, Math.min(1, dt * 3));
  const D = camD.d * zoom, T = camD.tgt;
  camera.position.set(T.x + ce * Math.cos(az) * D, T.y + Math.sin(el) * D, T.z + ce * Math.sin(az) * D);
  if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * shake * 0.08; camera.position.y += (Math.random() - 0.5) * shake * 0.08; }
  camera.lookAt(T);
  // 毛玉がカメラと犬の間に入ったら透かす（毛玉の側から見ても犬が見えるように。2026-11-23 運営者）
  let k = 0;
  if (ballVolShown > 1e-6) {
    const C = ballPos(ballR), cp = camera.position, dir = T.clone().sub(cp), L = dir.length(); dir.divideScalar(L);
    const t = C.clone().sub(cp).dot(dir);
    if (t > 0 && t < L) k = Math.max(0, Math.min(1, (ballR + 0.32 - C.distanceTo(cp.clone().addScaledVector(dir, t))) / (0.25 + 0.3 * ballR)));
  }
  setFade(pileU.uFade.value + ((k > 0.25 ? 0 : 1) - pileU.uFade.value) * Math.min(1, dt * 8));   // 隠すときは完全に消す
}
function setFade(f) { pileU.uFade.value = f; pileMat.uniforms.uOpac.value = 1.1 * f; ballShadow.material.opacity = f;
  pileVis = f > 0.01; if (pileR.mesh) pileR.mesh.visible = pileVis && pileR.ni > 0; for (const m of cot.mesh) if (m) m.visible = pileVis && m.count > 0; }
// ---- 怒る前のサイン
const tg0 = { p: tongue.position.clone(), s: tongue.scale.clone() };
// 怒った顔：目を細めて目じりを上げる、歯をむく
const eyeG = eyeBalls.map((b, i) => ({ g: b.parent, q: b.parent.quaternion.clone(), s: i === 0 ? -1 : 1 }));
const teeth = new THREE.Group(); headP.add(teeth); teeth.visible = false;
{
  const tm = new THREE.MeshPhongMaterial({ color: 0xe9e0cf, shininess: 30, specular: 0x222222 }), gum = new THREE.MeshPhongMaterial({ color: 0x3a1c1c, shininess: 10 });
  const rim = META.mouthRim, cy = META.mouthC[1];
  const near = (list, z) => list.reduce((b, q) => Math.abs(q[2] - z) < Math.abs(b[2] - z) ? q : b, list[0]);
  const up = rim.filter(q => q[1] >= cy - 0.004), lo = rim.filter(q => q[1] < cy - 0.004);
  for (const [list, sgn] of [[up, -1], [lo, 1]]) {
    for (let k = -3; k <= 3; k++) {
      const z = k * 0.0058, q = near(list, z), can = Math.abs(k) === 3;
      const m = can ? new THREE.Mesh(new THREE.ConeGeometry(0.0024, 0.0085, 8), tm) : new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0036, 0.0044), tm);
      m.position.set(q[0] - 0.0028, q[1] + sgn * (can ? 0.004 : 0.0026), z * 0.96); if (can && sgn < 0) m.rotation.x = Math.PI;
      m.rotation.y = -z * 18; teeth.add(m);
    }
    const g = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0026, 6, 24, Math.PI), gum);
    const q0 = near(list, 0); g.position.set(q0[0] - 0.02, q0[1] - sgn * 0.0005, 0); g.rotation.set(Math.PI / 2, 0, 0); g.scale.set(0.95, 0.95, 0.6); teeth.add(g);
  }
}
let angry = 0;
function tells(dt) {
  const a = anger;
  const mad = state === 'gau' || (state === 'result' && endBy === 'gau');
  angry += ((mad ? 1 : 0) - angry) * Math.min(1, dt * 14);
  U.uAngry.value = angry; teeth.visible = angry > 0.02; teeth.scale.setScalar(0.6 + 0.4 * angry);
  for (const e of eyeG) { e.g.scale.y = 1 - 0.38 * angry; e.g.quaternion.copy(e.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), e.s * 0.32 * angry)); }
  const tin = Math.max(sm(0.25, 0.48, a), angry);                                   // 1. 舌が引っこむ（笑顔が消える）
  tongue.scale.set(tg0.s.x * (1 - 0.85 * tin), tg0.s.y, tg0.s.z * (1 - 0.3 * tin)); tongue.position.copy(tg0.p).add(new THREE.Vector3(-0.022 * tin, 0.004 * tin, 0));
  const earB = sm(0.32, 0.58, a);                                   // 2. 耳が寝る
  for (const eg of ears) { const s = eg.scale.z; eg.rotation.set(s * (META.earRot[0] + earB * 0.35), META.earRot[1], META.earRot[2] + earB * 1.0); }
  const tailT = Math.max(sm(0.35, 0.65, a), angry);                 // しっぽが立つ（後ろからでも見えるサイン）
  U.uTail.value += (tailT - U.uTail.value) * Math.min(1, dt * 5);
  const whale = sm(0.45, 0.65, a);                                  // 3. 白目
  U.uWhale.value = whale;
  const camL = dog.worldToLocal(camera.position.clone()).sub(new THREE.Vector3().fromArray(META.hpos));
  const yawC = Math.max(-1.5, Math.min(1.5, Math.atan2(-camL.z, camL.x))), pitC = Math.max(-0.3, Math.min(0.5, Math.atan2(camL.y, Math.hypot(camL.x, camL.z))));
  let yT, pT;
  if (mad) { yT = yawC; pT = pitC - 0.12; }
  else {
    const turn = sm(0.6, 0.95, a);                                  // 4. 振り向く
    let iy = Math.sin(tNow * 0.23) * 0.15, ip = Math.sin(tNow * 0.31) * 0.04 - 0.03;
    if (pull) { const pw = pull.P.parent.localToWorld(pull.local.clone()); const pl = dog.worldToLocal(pw).sub(new THREE.Vector3().fromArray(META.hpos)); iy = Math.atan2(-pl.z, pl.x) * 0.45; }
    yT = iy * (1 - turn) + yawC * 0.7 * turn; pT = ip * (1 - turn) + pitC * 0.5 * turn;
  }
  const k = state === 'gau' ? 18 : state === 'result' ? 4 : 2.5;
  headYaw += (yT - headYaw) * Math.min(1, dt * k); headPitch += (pT - headPitch) * Math.min(1, dt * k);
  const gr = sm(0.74, 0.95, a);                                     // 5. 唸る（小刻みに震える）
  // うなり声を文字でも（音を消していても、端末がマナーモードでもわかるように）。頭の上で震える
  const gt = $('growlT'), go = state === 'play' ? Math.min(1, gr * 1.6) : 0; gt.style.opacity = go;
  if (go > 0) { const s = toScreen(headP.localToWorld(new THREE.Vector3(0.02, 0.2, 0))); gt.style.left = s.x + (Math.random() - 0.5) * 5 * go + 'px'; gt.style.top = Math.max(110, s.y) + (Math.random() - 0.5) * 5 * go + 'px'; }
  headP.rotation.set(gr * Math.sin(tNow * 70) * 0.006, headYaw, headPitch + gr * Math.sin(tNow * 53) * 0.006);
  if (AC && LOOP.pant) LOOP.pant.gain.setTargetAtTime((state === 'play' || state === 'title') ? (1 - tin) * 0.35 : 0, AC.currentTime, 0.2);
  const stiff = sm(0.55, 0.7, a);                                   // 体がこわばる（息が止まる）
  dog.scale.y = 1 + (1 - stiff) * 0.01 * Math.sin(tNow * 2.3);
  if (AC && LOOP.growl) { LOOP.growl.gain.setTargetAtTime(state === 'play' ? sm(0.7, 0.92, a) * 0.9 : 0, AC.currentTime, 0.12); growl.g.gain.setTargetAtTime(0, AC.currentTime, 0.05); growl.lg.gain.setTargetAtTime(0, AC.currentTime, 0.05); }
  else if (growl && AC) { const v = state === 'play' ? gr * 0.5 : 0; growl.g.gain.setTargetAtTime(v * 0.6, AC.currentTime, 0.08); growl.lg.gain.setTargetAtTime(v * 0.4, AC.currentTime, 0.08); growl.o.frequency.setTargetAtTime(70 + gr * 15, AC.currentTime, 0.1); }
}

// ---- ループ
let last = performance.now(); const hudS = { t: '', d: '' };
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; tNow += dt;
  if (state === 'play' || state === 'title') {
    let sx = 0, sy = 0;
    if (keys.ArrowLeft || keys.a) sx = -1; if (keys.ArrowRight || keys.d) sx = 1; if (keys.ArrowUp || keys.w) sy = -1; if (keys.ArrowDown || keys.s) sy = 1;
    if (state === 'title') sx = 0.06;
    az += sx * 2.0 * dt; el = Math.max(0.15, Math.min(1.1, el - sy * 0.9 * dt));
  }
  if (state === 'play') {
    pullUpdate(dt);
    timeLeft -= dt;
    if (anger >= 1) startGau();
    else if (timeLeft <= 0) startTimeUp();
    else if (pull) idleT = 0; else { idleT += dt; if (idleT > 0.6) anger = Math.max(irrit, anger - G.decay * dt); }
    anger = Math.max(anger, irrit);
    const dia = ballVolShown > 0 ? Math.cbrt(3 * ballVolShown / (4 * Math.PI)) * 200 : 0;
    const tl = Math.max(0, Math.ceil(timeLeft - bonusHold)), ts = TX.hudTime(tl), ds = TX.hudDia(dia.toFixed(1));   // 文字が変わったときだけ書く
    if (ts !== hudS.t) { hudS.t = ts; $('timer').textContent = ts; $('timer').classList.toggle('low', tl <= 10); }
    if (ds !== hudS.d) { hudS.d = ds; $('dia').textContent = ds; }
    if (G.showMeter) { $('meter').firstChild.style.width = Math.min(100, anger * 100) + '%'; $('mFloor').style.left = Math.min(100, irrit * 100) + '%'; }
  }
  if ((state === 'gau' || state === 'timeup') && performance.now() - gauT > 1600) showResult();
  if (flashT > 0) {
    flashT -= dt; if (flashT <= 0) $('msg').style.opacity = 0;
    const s = toScreen(dog.localToWorld(new THREE.Vector3(-0.02, 0.62, 0)));   // 柴犬の上
    const mw = $('msg').offsetWidth / 2 + 8; $('msg').style.left = Math.max(mw, Math.min(cv.clientWidth - mw, s.x)) + 'px';   // 画面の端からはみ出さない $('msg').style.top = Math.max(110, Math.min(cv.clientHeight - 80, s.y)) + 'px';
  }
  tells(dt); updateFloaters(dt); updateBall(dt); updateFlying(dt); updateParts(dt); camUpdate(dt); updateHand(dt);
  for (const g of strandGeos) g.setDrawRange(0, Math.floor(g.userData.N * P.strands) * (PTS - 1) * 6);
  cotSync(camera); renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
function startGau() {
  state = 'gau'; endBy = 'gau'; gauT = performance.now(); shake = 0.45; anger = 1;
  if (pull) endPull({ pointerId: pull.id });
  shellU.uShellL.value = P.shellL * 1.25;                           // 毛が逆立つ
  const g = $('gau'); g.textContent = TX.gau; g.style.opacity = 1; g.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.4 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
  sfx.bark(); $('red').style.opacity = 1;
}
function startTimeUp() {
  state = 'timeup'; endBy = 'time'; gauT = performance.now(); anger = 0;   // 時間切れ：犬は落ち着いたまま
  if (pull) endPull({ pointerId: pull.id });
  const g = $('gau'); g.textContent = TX.timeup; g.style.opacity = 1;
  g.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
  sfx.bonus();
}
// 称号は毛玉の直径（cm）で決める（2026-11-22 運営者）
const TITLE_CM = [20, 40, 60, 80, 100, Infinity];   // 初めての／見習い／一般的な／慣れてきた／プロの／伝説の毛づくろい（名前は STR.titles）
function showResult() {
  state = 'result'; $('gau').style.opacity = 0; ['arrows', 'hud', 'timer', 'snd', 'langBtn'].forEach(id => $(id).classList.add('hide')); $('red').style.opacity = 0;
  const v = ballVolTarget, dia = v > 0 ? Math.cbrt(3 * v / (4 * Math.PI)) * 200 : 0, hiki = v / META.vol;
  const ttl = TX.titles[TITLE_CM.findIndex(c => dia < c)];
  $('rDia').textContent = TX.rDia(dia.toFixed(1)); $('rHiki').textContent = TX.rHiki(hiki.toFixed(2)); $('rTtl').textContent = TX.rTtl(ttl); $('shot').alt = TX.shot;
  gaStart(); ga('game_end', { result: endBy === 'time' ? 'time_up' : 'angry', score: +dia.toFixed(1) });
  shareText = TX.share(dia.toFixed(1), hiki.toFixed(2));
  const rk = LS.get('shiba_rank2', []); rk.push({ d: +dia.toFixed(1), h: +hiki.toFixed(2), t: Date.now() }); rk.sort((a, b) => b.d - a.d); LS.set('shiba_rank2', rk.slice(0, 10));
  lastRec = { score: Math.round(dia * 10), plucks, secs: Math.round((performance.now() - playT0) / 100) / 10 }; rkSent = false; rankOpen(false); shareId = null;
  try { makeShot(); } catch (e) { console.warn(e); }
  $('res').classList.remove('hide');
  syncAgain();   // 動画リワードの回なら「もう一度」を2行に（initReward）
}
// 結果の画像：犬と毛玉の絵だけ（数字と称号は画像の下に文字で出す。2026-11-22 運営者）
const SHOT = { zoom: 0.9, lift: 0.045 };   // 結果の絵の寄り具合（1 = 犬と毛玉がちょうど入る距離）と、絵を下へ寄せる量
function makeShot() {
  const W = 1200, H = 630, rt = new THREE.WebGLRenderTarget(W, H), cam = new THREE.PerspectiveCamera(30, W / H, 0.02, 30);
  const tv = Math.tan(15 * Math.PI / 180), mad = endBy === 'gau';
  // 画角は終わり方によらず同じ（顔が見える正面寄りから、犬と毛玉が入る距離）。変えるのは顔だけ（2026-11-22 運営者）
  // 犬と毛玉を手前に大きく（はみ出す手前まで寄せる）。上はシェア画像の文字の分を空けるため、少し下に寄せる（2026-11-23 運営者）
  const a = -0.45, e = 0.2, fv = fitView(a, e, tv * 0.98, tv * W / H * 0.99), d = fv.d * SHOT.zoom, tgt = fv.tgt.clone(); tgt.y += SHOT.lift * d;
  cam.position.set(tgt.x + Math.cos(e) * Math.cos(a) * d, tgt.y + Math.sin(e) * d, tgt.z + Math.cos(e) * Math.sin(a) * d); cam.lookAt(tgt);
  // 頭を、この写真のカメラへ向ける（ゲームのカメラが後ろにあっても顔が写る）
  const keepRot = headP.rotation.clone(); dog.updateMatrixWorld();
  const cl = dog.worldToLocal(cam.position.clone()).sub(new THREE.Vector3().fromArray(META.hpos));
  headP.rotation.set(0, Math.max(-1.5, Math.min(1.5, Math.atan2(-cl.z, cl.x))) * (mad ? 1 : 0.8), Math.max(-0.3, Math.min(0.5, Math.atan2(cl.y, Math.hypot(cl.x, cl.z)))) - (mad ? 0.12 : 0.05));
  const keepPx = U.uPx.value, keepF = pileU.uFade.value, keepH = hand.g.visible; U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / H; setFade(1); hand.g.visible = false; cotSync(cam);
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(null); U.uPx.value = keepPx; headP.rotation.copy(keepRot); setFade(keepF); hand.g.visible = keepH;
  const buf = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  g.putImageData(img, 0, 0); shotCanvas = c;
  $('shot').src = c.toDataURL('image/jpeg', 0.88);
}
// ---- Xでシェア：結果の絵に直径と称号を入れた画像を R2 に置き、共有ページ（/s/<id>）の URL で投稿する（手本は sanma。2026-11-23 運営者）
let shotCanvas = null, shareId = null, shareFont = null;
function loadShareFont(text) {   // 字は OGP と同じ Hachi Maru Pop。使う字を渡して読む（渡さないと漢字の分割ファイルが読まれない）
  if (!shareFont) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Hachi+Maru+Pop&display=block'; document.head.append(l); shareFont = new Promise(ok => { l.onload = ok; l.onerror = ok; setTimeout(ok, 2500); }); }
  return shareFont.then(() => Promise.race([document.fonts.load('80px "Hachi Maru Pop"', text), new Promise(ok => setTimeout(ok, 2500))])).catch(() => {});
}
async function buildShare() {
  const d = (lastRec.score / 10).toFixed(1), ttl = TX.titles[TITLE_CM.findIndex(c => lastRec.score / 10 < c)];
  const l1 = LANG === 'en' ? `${d} cm fur ball!` : `直径 ${d}cm`, l2 = TX.rTtl(ttl), l3 = LANG === 'en' ? 'Shedding Shiba' : '柴犬（換毛期）';
  await loadShareFont(l1 + l2 + l3);
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d');
  g.drawImage(shotCanvas, 0, 0); g.lineJoin = 'round'; g.textBaseline = 'alphabetic';
  const draw = (t, x, y, px, fill, max) => {   // 白とこげ茶の縁取り（OGP と同じ）。長ければ縮める
    g.font = `${px}px "Hachi Maru Pop", sans-serif`; const w = g.measureText(t).width; if (w > max) { px = Math.floor(px * max / w); g.font = `${px}px "Hachi Maru Pop", sans-serif`; }
    g.save(); g.shadowColor = 'rgba(60,30,10,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 6; g.strokeStyle = '#5a3418'; g.lineWidth = px * 0.24; g.strokeText(t, x, y); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = px * 0.14; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y);
  };
  g.textAlign = 'left'; draw(l1, 48, 112, 96, '#e2782a', 760); draw(l2, 52, 186, 46, '#7a4a26', 760);
  g.textAlign = 'right'; draw(l3, 1164, 600, 40, '#e2782a', 500);
  return c;
}
const jpeg = (c, q) => new Promise(ok => c.toBlob(ok, 'image/jpeg', q));
async function uploadShare() {
  if (shareId) return shareId;
  if (!shotCanvas || !lastRec) return null;
  const c = await buildShare();
  let img = await jpeg(c, 0.85);
  if (img && img.size > 190 * 1024) img = await jpeg(c, 0.65);
  if (!img) return null;
  const form = new FormData(); form.append('img', img, 'share.jpg'); form.append('score', String(lastRec.score)); form.append('lang', LANG);
  const r = await fetch('api/share', { method: 'POST', body: form });
  if (r.status !== 201) return null;
  return (shareId = (await r.json()).id);
}
function reset() {
  for (const P_ of PARTS) {
    for (const g of [P_.p.ug, P_.p.gg]) { const a = g.attributes.aAlive; a.array.fill(255); markRange(a, 0, a.array.length); }
    const bd = P_.p.base.geometry.attributes.aDens.array; bd.fill(1); P_.p.base.geometry.attributes.aDens.needsUpdate = true;
  }
  for (const f of flying) { scene.remove(f.mesh); f.mesh.geometry.dispose(); } flying.length = 0; pileV = 0;   // 飛んでいる房の材質は flyMat（共有）
  pileR.nv = pileR.ni = 0; if (pileR.mesh) pileR.mesh.geometry.setDrawRange(0, 0);
  cot.n = 0; for (const m of cot.mesh) if (m) { m.count = 0; m.visible = false; m.userData.list = null; }
  shellU.uShellL.value = P.shellL; anger = 0; irrit = 0; plucks = 0; idleT = 0; ballVolTarget = 0; ballVolShown = 0; pull = null; hand.on = false; hand.vis = 0; hand.open = 1; timeLeft = G.time; bonusHold = 0; flT = 2.5; endBy = 'gau'; headYaw = 0; headPitch = 0; zoomU = 1; angry = 0;
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].kind !== 'dust') parts.splice(i, 1);
  while (floaters.length) removeFloater(floaters[0], false);
}
let shareText = '', lastRec = null, rkSent = false, playT0 = 0;
function begin() {
  if (rw.showing || soundHold) { rw.showing = 0; holdSound(false); }   // リワード動画の間にほかの経路で始めても、音を止めたままにしない
  if (state === 'result') ga('game_retry');
  gaStarted = false; playT0 = performance.now();
  audioInit(); reset(); state = 'play'; az = -0.72; el = 0.48;
  ['start', 'res'].forEach(id => $(id).classList.add('hide')); ['arrows', 'hud', 'timer', 'snd'].forEach(id => $(id).classList.remove('hide'));
  if (langDlg.open) langDlg.close();
  document.body.append($('snd'));   /* プレイ中は「言語」を出さず（開始画面のカードの中に残る）、♪ だけを body へ移して画面の右上に出す（#snd の fixed） */
  $('meter').classList.toggle('hide', !G.showMeter);
  flash(TX.tut);
}
$('go').onclick = begin; $('again').onclick = onAgain;   // onAgain：動画リワードの回は動画を出す。ほかの回は今までどおり begin（下の「リワード動画」）
addEventListener('wheel', e => { zoomU = Math.max(0.45, Math.min(1.2, zoomU * (1 + e.deltaY * 0.001))); }, { passive: true });
// 押した直後に空のタブを開いてから投稿画面へ移す（ポップアップを止められないように）。画像を送れなかったら、ゲームの URL で投稿画面を開く
// 共有ページの URL は waqk.jp では https://waqk.jp/shibainu/s/<id>、試験用のアドレス・手元ではそのアドレスの /s/<id>
const shareBase = location.hostname === 'waqk.jp' ? 'https://waqk.jp/shibainu' : location.origin + location.pathname.replace(/\/(en\/)?(index\.html)?$/, '');
$('share').onclick = async () => {
  if ($('share').disabled) return;
  ga('share', { method: 'x' }); $('share').disabled = true;
  const w = window.open('', '_blank');
  let url = LANG === 'en' ? 'https://waqk.jp/shibainu/en/' : 'https://waqk.jp/shibainu/';
  try { const id = await uploadShare(); if (id) url = `${shareBase}/s/${id}`; } catch (e) {}
  const u = 'https://x.com/intent/post?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url);
  if (w) { w.opener = null; w.location.href = u; } else window.open(u, '_blank', 'noopener');
  $('share').disabled = false;
};
// 言語：開始画面の「言語」でダイアログを開いて選ぶ。今の言語に印（aria-current）。暗幕を押しても閉じる
const langDlg = $('langDlg');
$('langBtn').onclick = () => {
  for (const b of langDlg.querySelectorAll('[data-lang]')) b.setAttribute('aria-current', String(b.dataset.lang === LANG));
  langDlg.showModal();
};
langDlg.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) { const r = langDlg.getBoundingClientRect(); if (e.target === langDlg && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) langDlg.close(); return; }
  if (b.dataset.lang && b.dataset.lang !== LANG) applyLang(b.dataset.lang);
  langDlg.close();
});
// ---- 全国ランキング（歴代／デイリーの TOP100。手本は sarumo-kikara・corn）。API はランキングを初めて開いたときと登録のときだけ
const API = 'api/scores';
const PLAYER = (() => { let p = LS.get('shiba_player', ''); if (!/^[A-Za-z0-9-]{8,40}$/.test(p)) { p = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2, 10); LS.set('shiba_player', p); } return p; })();
let board = null, boardT = 0, rkTab = 'all';
// リワード動画を見終わって読み直したときは、取得済みのランキングを sessionStorage の shiba_board から戻す（読み直しで API を呼ばない。boardT（dayStart）も戻すので24時間の扱いは同じ。reload で置く）
try { const s = JSON.parse(sessionStorage.getItem('shiba_board') || 'null'); sessionStorage.removeItem('shiba_board'); if (s && s.b) { board = s.b; boardT = s.t || 0; } } catch (e) {}
$('rkName').value = LS.get('shiba_name', '');
function rankOpen(open) {
  $('rankBox').classList.toggle('hide', !open);
  $('rankToggle').querySelector('.rk-open').classList.toggle('hide', open); $('rankToggle').querySelector('.rk-close').classList.toggle('hide', !open);
  $('rkForm').classList.toggle('hide', rkSent || !lastRec); $('rkErr').textContent = '';
  if (open) { if (!board || Date.now() > boardT + 864e5) loadBoard(); else drawBoard(); }
}
async function loadBoard() {
  try { const r = await fetch(`${API}?player=${encodeURIComponent(PLAYER)}`); if (!r.ok) throw 0; setBoard(await r.json()); } catch (e) { $('rkErr').textContent = TX.netErr; }
}
function setBoard(b) { board = b; boardT = b.dayStart || Date.now(); drawBoard(); }
function drawBoard() {
  const list = (board && board[rkTab === 'all' ? 'all' : 'daily']) || [], ol = $('rkList');
  $('tabAll').classList.toggle('on', rkTab === 'all'); $('tabDay').classList.toggle('on', rkTab === 'day');
  ol.innerHTML = ''; if (!list.length) { const li = document.createElement('li'); li.textContent = TX.noData; ol.append(li); return; }
  for (const x of list) { const li = document.createElement('li'), n = document.createElement('span'), b = document.createElement('b'); n.textContent = x.name; b.textContent = (x.score / 10).toFixed(1) + 'cm'; li.append(n, b); if (x.me) li.className = 'me'; ol.append(li); }
  const me = ol.querySelector('.me'); ol.scrollTop = me ? me.offsetTop - ol.clientHeight / 2 + me.offsetHeight / 2 : 0;   // 表の中だけ動かす（scrollIntoView はページまで動かす）
}
$('rankToggle').onclick = () => rankOpen($('rankBox').classList.contains('hide'));
// 開始画面のランキング：結果画面の表（#rankBox）をダイアログへ移して見せ、閉じたら結果のカードへ戻す
$('rankStart').onclick = () => {
  $('rankSlot').append($('rankBox')); $('rankBox').classList.remove('hide'); $('rkForm').classList.add('hide'); $('rkErr').textContent = '';
  $('rankDlg').classList.remove('hide'); if (!board || Date.now() > boardT + 864e5) loadBoard(); else drawBoard();
};
$('rankDlgClose').onclick = () => { $('rankDlg').classList.add('hide'); $('rankBox').classList.add('hide'); $('res').querySelector('.card').append($('rankBox')); };
$('tabAll').onclick = () => { rkTab = 'all'; drawBoard(); }; $('tabDay').onclick = () => { rkTab = 'day'; drawBoard(); };
// 「登録」→ 確認（名前と注意書き）→「登録する」で送る。「やめる」・Esc は名前の欄に戻る（2026-11-25）
const rkCf = $('rankConfirm');
$('rkForm').onsubmit = ev => {
  ev.preventDefault(); const name = $('rkName').value.trim(); $('rkErr').textContent = '';
  if (!name) { $('rkErr').textContent = TX.needName; return; }
  if (!lastRec || rkSent) return;
  $('rkCfName').textContent = LANG === 'en' ? `“${name}”` : `「${name}」`;
  rkCf.showModal(); rkCf.scrollTop = 0;
};
$('rkCfNo').onclick = () => rkCf.close();
rkCf.addEventListener('close', () => { if (rkCf.returnValue !== 'yes') $('rkName').focus(); rkCf.returnValue = ''; });
$('rkCfYes').onclick = () => { rkCf.close('yes'); sendRank($('rkName').value.trim()); };
// 登録を送っている間（リワード動画を見終わったあとの読み直しは、送り終わるまで5秒まで待つ。reload の afterSend）
let rankSending = false;
async function sendRank(name) {
  if (!lastRec || rkSent) return;
  rankSending = true;
  try {
    // keepalive：読み直しが5秒の待ちを超えても、送った登録は最後まで届ける（応答は受け取れないが、記録は残る）
    const r = await fetch(API, { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ player: PLAYER, name }, lastRec)) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 400 && j.error === 'ng_name') { $('rkErr').textContent = TX.ng; return; }   // 記録は残したまま、名前を直して登録し直せる
    if (r.status === 429) { $('rkErr').textContent = TX.tooFast; return; }
    if (!r.ok) throw 0;
    rkSent = true; LS.set('shiba_name', name); $('rkForm').classList.add('hide'); $('rkErr').textContent = TX.done; setBoard(j);
  } catch (e) { $('rkErr').textContent = TX.netErr; }
  finally { rankSending = false; }
}
$('snd').classList.toggle('off', muted);
$('snd').onclick = () => { muted = !muted; LS.set('shiba_muted', muted); $('snd').classList.toggle('off', muted); if (AC) AC.master.gain.value = muted ? 0 : 0.8; };
if (!/[?&]debug=1/.test(location.search)) $('adj').classList.add('hide');   // 調整パネルは ?debug=1 のときだけ
// ---- 調整（確認用）
const SPEC = [['angerK', '怒りやすさ', 0.2, 3, 0.05, G], ['decay', '休むと落ち着く速さ', 0, 0.4, 0.01, G], ['irrit', '1回ごとのうんざり', 0, 0.03, 0.001, G], ['slowSp', '速さの許し（大きいほど速く引いてもバレにくい）', 150, 1000, 10, G],['time', '制限時間（秒）', 20, 180, 5, G], ['flEvery', '浮き毛が出る間隔（秒）', 1, 15, 0.5, G], ['flLife', '浮き毛が残る時間（秒）', 3, 20, 0.5, G], ['bonusU', 'ボーナス1秒に要る毛の量', 30, 300, 10, G], ['radius', 'つかむ広さ（m）', 0.015, 0.06, 0.001, G], ['fluff', '毛玉のふくらみ', 1, 40, 0.5, G], ['strands', '毛の本数（割合）', 0.2, 1, 0.05, P], ['dpr', '解像度の上限', 0.75, 3, 0.25, P]];
$('panel').innerHTML = SPEC.map(([k, l, a, b, s, o]) => `<label>${l}：<b id="v_${k}">${o[k]}</b></label><input type="range" id="i_${k}" min="${a}" max="${b}" step="${s}" value="${o[k]}">`).join('') +
  `<label class="ck"><input type="checkbox" id="c_meter">怒りのメーターを出す</label><label class="ck"><input type="checkbox" id="c_no">怒らない（確認用）</label><button id="b_gau" style="height:32px;margin-top:6px">いま怒らせる</button><div id="info" style="margin-top:6px;color:#8a6a50"></div>`;
for (const [k, , , , , o] of SPEC) $('i_' + k).oninput = e => { o[k] = +e.target.value; $('v_' + k).textContent = o[k]; if (k === 'dpr') resize(); };
$('c_meter').onchange = e => { G.showMeter = e.target.checked; $('meter').classList.toggle('hide', !G.showMeter || state !== 'play'); };
$('c_no').onchange = e => { G.noAnger = e.target.checked; };
$('b_gau').onclick = () => { if (state === 'play') anger = 1; };
$('adj').onclick = () => { $('panel').classList.toggle('hide'); $('info').textContent = `抜いた回数 ${plucks}`; };
// 確認用の操作（自動テスト）
function autoPluck(n) {   // 確認用：体のあちこちから自動で抜く
  for (let k = 0; k < n; k++) {
    const P_ = PARTS[0], ug = P_.p.ug, s0 = Math.floor(Math.random() * ug.userData.N), pp = ug.userData.pos, local = new THREE.Vector3(pp[s0 * PTS * 3], pp[s0 * PTS * 3 + 1], pp[s0 * PTS * 3 + 2]);
    const uL = [], gL = [], ui = { sens: 0, loose: 0, n: 0 }, gi = { sens: 0, loose: 0, n: 0 };
    gather(ug, local, G.radius, 1, uL, ui); gather(P_.p.gg, local, G.radius, 0.35, gL, gi); setAlive(ug, uL, 0); setAlive(P_.p.gg, gL, 0);
    const q = { P: P_, local, uL, gL, n: uL.length + gL.length, sens: 1, tight: 0.5, tuft: makeTuft(P_, uL, gL) };
    const tip = local.clone().add(new THREE.Vector3(0, 0.06, 0)); updateTuft(q, tip, 1); pop(q, P_.parent.localToWorld(tip.clone()));
    flying[flying.length - 1].t = 0.999;
  }
}
if (/[?&]debug=1/.test(location.search)) window.__game = { P, G, begin, fl: () => floaters, cam3: () => camera, auto: autoPluck,  zoom: v => { zoomU = v; }, cam: (a, e) => { az = a; el = e; }, info: () => ({ plucks, irrit, pull: !!pull, ballR, timeLeft, floaters: floaters.map(f => ({ r: f.r, age: f.age, c: f.P.parent.localToWorld(f.c.clone()).toArray() })) }), state: () => state, anger: v => (v == null ? anger : (anger = v)), ball: () => ballVolTarget, pickAt: (x, y) => !!pick({ clientX: x, clientY: y }) };
// ---- ジーニーのオーバーレイ（PC 1689081・スマホ 1689080。animal-rocket の写し。2026-11-22）。ページを開いたときに1回だけ置く。
// PC かスマホかは 728px の帯が入る幅かで決める。横向きのスマホは出さない。手元・?debug=1・?adtest=1・?noads=1・Cookie では読まない。
// タグはジーニーから届いたもの（C:\src\geniee-tags-261120.txt）を一字も変えずに入れる。wrapper.min.js が読めなければ div を外す。
// ジーニーが body の最後に足す余白（#geniee_overlay_boots）の高さだけ、ゲーム（canvas）を上に縮める（--adB）
const GENIEE_HEAD = `<!-- Geniee Wrapper Head Tag -->
<script>
  window.gnshbrequest = window.gnshbrequest || {cmd:[]};
  window.gnshbrequest.cmd.push(function(){
    window.gnshbrequest.forceInternalRequest();
  });
<\/script>
<script async src="https://cpt.geniee.jp/hb/v1/237584/3621/wrapper.min.js"><\/script>
<script async src="https://securepubads.g.doubleclick.net/tag/js/gpt.js"><\/script>
<!-- /Geniee Wrapper Head Tag -->`;
const GENIEE_PC_OVERLAY = `<!-- Geniee Wrapper Body Tag 1689081 -->
<div data-cptid="1689081" style="display: block;">
<script>
  window.gnshbrequest.cmd.push(function() {
    window.gnshbrequest.applyPassback("1689081", "[data-cptid='1689081']");
  });
<\/script>
</div>
<!-- /Geniee Wrapper Body Tag 1689081 -->`;
const GENIEE_SP_OVERLAY = `<!-- Geniee Wrapper Body Tag 1689080 -->
<div data-cptid="1689080" style="display: block;">
<script>
  window.gnshbrequest.cmd.push(function() {
    window.gnshbrequest.applyPassback("1689080", "[data-cptid='1689080']");
  });
<\/script>
</div>
<!-- /Geniee Wrapper Body Tag 1689080 -->`;
function showGenieeOverlay() {
  if (!ADS.banner || ADS.dry || ADS.failed || ADS.geniee) return;
  if (innerWidth > innerHeight && innerHeight < 500) return;
  const pc = innerWidth - 16 >= 728;
  if (ADS[pc ? 'provider_pc' : 'provider_sp'] !== 'geniee') return;
  ADS.geniee = true;
  const body = gFrag(pc ? GENIEE_PC_OVERLAY : GENIEE_SP_OVERLAY), div = body.querySelector('[data-cptid]');
  genieeHead().addEventListener('error', () => { ADS.failed = true; div.remove(); });
  document.body.append(body);
}
// ジーニーの head タグ（wrapper.min.js）は1ページに1回だけ入れる。オーバーレイとリワード動画（initReward）で共有する（2026-12-02）。戻り値は wrapper.min.js の script 要素
const gFrag = (html) => document.createRange().createContextualFragment(html);
let genieeScript = null;
function genieeHead() {
  if (!genieeScript) genieeScript = document.querySelector('script[src*="cpt.geniee.jp"]');
  if (!genieeScript) { const head = gFrag(GENIEE_HEAD); genieeScript = head.querySelector('script[src*="cpt.geniee.jp"]'); document.head.append(head); }
  return genieeScript;
}
{ // 広告の余白の高さを --adB に（余白が足されたら、その大きさの変化も追う）
  const ro = new ResizeObserver(es => { for (const e of es) document.documentElement.style.setProperty('--adB', Math.round(e.target.getBoundingClientRect().height) + 'px'); });
  const watch = () => { const b = document.getElementById('geniee_overlay_boots'); if (b && !b.dataset.watched) { b.dataset.watched = '1'; ro.observe(b); } };
  new MutationObserver(watch).observe(document.body, { childList: true }); watch();
}
showGenieeOverlay();
// ---- リワード動画（ジーニーの WEB 動画リワード。2026-12-02 運営者、設定は head の ADS.reward・ADS.rewardEvery。手本は man-on-the-rock・corn）
// ページを開いたときに1本読み（loadAllParallely）、動画を出す回（rewardTurn）で読めている（loaded）ときだけ「もう一度」を2行（#again.reward「(15秒広告を表示)」）にする。
// 動画を出す回：前に動画を見終わってから、ふつうの「もう一度」を ADS.rewardEvery - 1 回以上押したあと（3 なら3回目）。
// その回に読めていなければふつうの回にし、次の「もう一度」に持ち越す（4回目以降に読めていればその回に出す。2026-12-08）。
// 押すと動画を出し（display）、見終わって閉じたら（closed の isRewarded か rewarded）数を0に戻して読み直し、開始画面を出さずにすぐ begin()（shiba_autostart。ふつうの「もう一度」と同じ始まり方。次の動画は読み直したページで読む）。
// ふつうの回は今までどおり数を1つ増やして begin（ページの中ですぐ次のプレイ）。ランキングは sessionStorage の shiba_board で持ち越す（読み直しで API を呼ばない）。
// 登録を送っている間（rankSending）は送り終わるまで（5秒まで）読み直さない（afterSend。登録の POST は keepalive）。
// 途中で閉じたら retry() で読み直し、結果画面のまま（数は変えず、次に押したときも動画の回）。読めない（timeout・スクリプトが読めない）回・動画を出さない回は今までどおりの「もう一度」で、広告がなくても遊べなくはしない。
// 動画を出してから5秒たっても閉じた知らせがなく、もう一度押されたら、音を戻してそのまま始める（5秒以内は何もしない。あとから閉じた知らせが来ても読み直さない）。動画の間は効果音を止める（holdSound）。
// 読み込みが時間切れ（timeout）になったら、20秒・60秒・180秒後に retry() で読み直す（1ページで最大3回。タブが表に出ているときだけ。rwRetry）。
// 手元・?debug=1・?adtest=1（ADS.dry）、?noads=1・Cookie・waqk.jp 以外（ADS.reward が false）では読まない。GA4 に reward_show・reward_done・reward_close・reward_timeout
// reward_loaded・reward_timeout に n（0 が最初の読み込み、1〜3 が何回目の読み直しのあとか）。ジーニーの head タグが読めなかったら reward_error。
const rw = { ready: false, showing: 0, granted: false, leaving: false, n: 0, timer: 0, wait: false };
// shiba_retry_n：前に動画を見終わってから、ふつうの「もう一度」を押した回数（タブを閉じるまで。読み直しをまたいで持ち越す）
let retryN = 0;
try { retryN = +sessionStorage.getItem('shiba_retry_n') || 0; } catch (e) {}
function setRetry(n) { retryN = n; try { sessionStorage.setItem('shiba_retry_n', String(retryN)); } catch (e) {} }
function rewardTurn() { return rw.ready && !rw.showing && retryN >= Math.max(1, ADS.rewardEvery || 1) - 1; }
function syncAgain() { $('again').classList.toggle('reward', rewardTurn()); }
const gnReward = (fn) => { window.gn_wrapper_queue = window.gn_wrapper_queue ?? []; window.gn_wrapper_queue.push(() => window.gnsrwdmod.cmd.push(fn)); };
const afterSend = (fn, t0 = Date.now()) => (rankSending && Date.now() - t0 < 5000 ? setTimeout(() => afterSend(fn, t0), 100) : fn());
// 結果画面の「もう一度」。動画を出さない回は今までどおり begin（begin が game_retry を送る）
function onAgain() {
  if (state !== 'result' || rw.leaving) return;
  if (rewardTurn()) { showReward(); return; }   // 動画リワードの回。見終わって閉じたら数を0に戻して読み直し（initReward の closed）
  if (rw.showing && performance.now() - rw.showing < 5000) return;   // 動画を出した直後は重ねて押さない
  if (rw.showing) { rw.showing = 0; holdSound(false); }   // 出してから5秒たっても閉じた知らせがない（動画が出なかった）ときは、音を戻してそのまま始める
  setRetry(retryN + 1);
  begin();
}
// 見終わったあとの読み直し：登録の送信を待ってから、すぐ始める印と取得済みのランキングを置いて読み直す（起動時の shiba_autostart・shiba_board）
function reload() {
  rw.leaving = true;
  afterSend(() => {
    try { sessionStorage.setItem('shiba_autostart', '1'); if (board) sessionStorage.setItem('shiba_board', JSON.stringify({ b: board, t: boardT })); } catch (e) {}
    location.reload();
  });
}
function initReward() {
  if (!ADS.reward || ADS.dry || ADS.failed) return;
  genieeHead().addEventListener('error', () => { rw.ready = false; syncAgain(); ga('reward_error'); });
  document.addEventListener('visibilitychange', rwRetry);
  gnReward(() => window.gnsrwdmod.loadAllParallely({
    rewarded: () => { rw.granted = true; },
    loaded: () => { rw.ready = true; syncAgain(); ga('reward_loaded', { n: rw.n }); },
    closed: (payload) => {
      const wasShowing = rw.showing; rw.showing = 0;
      if (payload?.isRewarded || rw.granted) {
        ga('reward_done');
        // 5秒の逃げ道で先に次のプレイを始めていたら、読み直さない（数はもう数えた）
        if (!wasShowing || state !== 'result') { holdSound(false); return; }
        rw.leaving = true;
        // イベントの中で直接ページを移さない（ジーニーの注意書き）
        setTimeout(() => { setRetry(0); ga('game_retry', { via: 'reward' }); reload(); }, 0);
      } else {
        ga('reward_close');
        holdSound(false);
        syncAgain();
        window.gnsrwdmod.retry();
      }
    },
    timeout: () => { rw.ready = false; syncAgain(); ga('reward_timeout', { n: rw.n }); rwSchedule(); },
  }));
}
// 時間切れのあとの読み直し：RW_WAIT[rw.n] 秒後に rwRetry。1ページで最大3回（4回目は読まない）
const RW_WAIT = [20, 60, 180];
function rwSchedule() {
  if (rw.timer || rw.wait || rw.n >= RW_WAIT.length) return;
  rw.timer = setTimeout(() => { rw.timer = 0; rw.wait = true; rwRetry(); }, RW_WAIT[rw.n] * 1000);
}
function rwRetry() {
  if (!rw.wait || rw.leaving) return;
  if (rw.showing || rw.ready) { rw.wait = false; return; }   // 動画の途中（閉じたあとの retry() に任せる）・もう読めている：読み直さない
  if (document.visibilityState !== 'visible') return;   // 裏にある間は待ち、表に戻ったとき（visibilitychange）に続ける
  rw.wait = false; rw.n++;
  gnReward(() => window.gnsrwdmod.retry());
}
function showReward() {
  rw.showing = performance.now(); rw.granted = false; rw.ready = false; syncAgain();
  holdSound(true);   // 動画の音と重ねない（見終わったら読み直す。途中で閉じたら closed で戻す）
  ga('reward_show');
  gnReward(() => window.gnsrwdmod.display());
}
initReward();
$('load').remove(); requestAnimationFrame(loop);
const go = $('go'); go.disabled = false;
function startTexts() {   /* 開始画面の JS で書く文字（はじめる・この端末の最高）。言語を選び直したときも書き直す */
  if (!go.disabled) go.textContent = TX.start;
  const rk = LS.get('shiba_rank2', []); if (rk.length) $('best').textContent = TX.best(rk[0].d, rk[0].h);
  if (board && !$('rankBox').classList.contains('hide')) drawBoard();
}
startTexts();
// リワード動画を見終わって読み直したとき：印を消してから、開始画面を飛ばして begin()（ふつうの「もう一度」と同じ始まり方。game_retry は読み直す前に送った）
// 音は自動では鳴らせないので、最初に画面を押したときに鳴り始める（毛をつまんだときの audioInit と同じ）
{
  let auto = null;
  try { auto = sessionStorage.getItem('shiba_autostart'); sessionStorage.removeItem('shiba_autostart'); } catch (e) {}
  if (auto) { begin(); addEventListener('pointerdown', () => audioInit(), { once: true, capture: true }); }
  document.documentElement.classList.remove('autostart');   // head で隠した開始画面を戻す（begin で #start は hide になっている）
}
}
