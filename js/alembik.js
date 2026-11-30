// alembik.js — ALEMBİK: hamam planında (dört eyvan, dört halvet, göbek taşı) damıtma odası.
//   Kubbe: 560 filgözü = 560 saniye. Kayıt gerçek zamanda oynar; sıradaki delikten buhara bir ışık huzmesi iner, damla göbek taşına düşer.
//   attention  → huzmenin parlaklığı ve zemine ulaşma mesafesi
//   meditation → buharın yoğunluğu (kayıt boyunca yavaşça düşer: hava açılır)
//   arousal    → huzme rengi (periwinkle → magenta → amber) + buharın hızı
//   valid = 0  → solgun, renksiz huzme (karanlık değil: karanlık "düşük değer" gibi okunurdu)
//   dört yağ   → köşe halvetleri: belge katmanı. HİÇBİR EEG değeri tek bir yağa atfedilmez; karışım merkezde buharların birleşmesidir.
// chamber.js'teki DataChamber ile aynı arayüz (root, setSeries, setBeacon, update, startPose, pointAt, clear, dispose).

import * as THREE from 'three';
import { paletteAt, tone } from './shell.js';
import { DOME, HALVETS, HALVET_NOTE, apertureLayout, beamFloor, wallRadius, wallHeight } from './dome.js';

export const MAPPING = Object.freeze({ ds: 1, steam: 1600, beams: 8 });

const lerp = (a, b, t) => a + (b - a) * t;
const lin = (arr, i) => { const i0 = Math.floor(i); const i1 = Math.min(arr.length - 1, i0 + 1); return arr[i0] + (arr[i1] - arr[i0]) * (i - i0); };

function softSprite(size = 64) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function beamTexture() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#555'); gr.addColorStop(1, '#000');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}
function labelTexture(h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 220;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.shadowColor = 'rgba(255,140,200,0.8)'; g.shadowBlur = 12;
  g.fillStyle = '#fff'; g.font = '300 56px Arial, sans-serif'; g.fillText(h.name, 256, 62);
  g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '28px Arial, sans-serif';
  g.fillText(h.lines[0], 256, 112); g.fillText(h.lines[1], 256, 148);
  g.fillStyle = 'rgba(255,200,120,0.75)'; g.font = 'italic 24px Arial, sans-serif'; g.fillText(HALVET_NOTE, 256, 192);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const addMat = (extra = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...extra });

export class AlembikChamber {
  constructor() {
    this.root = new THREE.Group(); this.root.name = 'alembik';
    this.playhead = true; // zaman = kubbedeki oynatma kafası (ziyaretçinin konumu değil)
    this.series = null; this.spiral = null; this.idx = 0; this._time = 0;
    this._disposables = []; this._textures = [];
    this.cur = { att: 0.5, med: 0.5, aro: 0.5 };
  }

  setSeries(series) {
    this.clear();
    this.series = series;
    const n = series.n, root = this.root, sm = series.smooth;
    const track = (o) => { this._disposables.push(o); return o; };
    const dark = (hex, extra = {}) => new THREE.MeshBasicMaterial({ color: hex, ...extra });
    const wr = wallRadius(), wh = wallHeight();

    // zemin, göbek taşı, duvar, kubbe
    const floor = track(new THREE.Mesh(new THREE.CircleGeometry(wr, 64).rotateX(-Math.PI / 2), dark(0x0d0a1c)));
    const gobek = track(new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.28, 8).translate(0, 0.14, 0), dark(0x241c3a)));
    const gobekEdge = track(new THREE.Mesh(new THREE.RingGeometry(2.25, 2.34, 8).rotateX(-Math.PI / 2).translate(0, 0.285, 0), addMat({ color: 0xff8fd0, opacity: 0.5 })));
    const wall = track(new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, wh, 48, 1, true).translate(0, wh / 2, 0), dark(0x120e22, { side: THREE.BackSide })));
    const dome = track(new THREE.Mesh(new THREE.SphereGeometry(DOME.R, 64, 24, 0, Math.PI * 2, 0, DOME.thetaMax).translate(0, DOME.cy, 0), dark(0x171230, { side: THREE.BackSide })));
    root.add(floor, gobek, gobekEdge, wall, dome);

    // 560 filgözü
    const ap = (this.ap = apertureLayout(n));
    const holes = track(new THREE.InstancedMesh(new THREE.CircleGeometry(0.13, 12), addMat({ color: 0xffffff }), n));
    holes.frustumCulled = false;
    const o = new THREE.Object3D(), tgt = new THREE.Vector3(0, DOME.cy, 0);
    for (let i = 0; i < n; i++) {
      o.position.set(ap[i * 3] * 0.995, ap[i * 3 + 1] - (ap[i * 3 + 1] - DOME.cy) * 0.005, ap[i * 3 + 2] * 0.995);
      o.lookAt(tgt); o.updateMatrix(); holes.setMatrixAt(i, o.matrix); holes.setColorAt(i, new THREE.Color(0.07, 0.06, 0.14));
    }
    root.add(holes); this.holes = holes;
    // her saniyenin temel rengi (EEG'den; geçersizse solgun)
    this.base = new Float32Array(n * 3); const rgb = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      if (!series.valid[i]) { this.base.set([0.7, 0.7, 0.8], i * 3); continue; }
      paletteAt(tone(sm.arousal[i]), rgb); const k = 0.35 + 0.65 * sm.attention[i];
      this.base.set([rgb[0] * k, rgb[1] * k, rgb[2] * k], i * 3);
    }

    // dört halvet
    this.halvets = HALVETS.map((h) => {
      const a = (h.angleDeg * Math.PI) / 180, c = [Math.cos(a), Math.sin(a)];
      const tint = new THREE.Color(...h.tint);
      const arch = track(new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 8, 28, Math.PI).scale(1, 1.6, 1), addMat({ color: tint, opacity: 0.8 })));
      const pane = track(new THREE.Mesh(new THREE.CircleGeometry(1, 24, 0, Math.PI).scale(1, 1.6, 1), addMat({ color: tint, opacity: 0.07 })));
      for (const m of [arch, pane]) { m.position.set(c[0] * (wr - 0.05), 0, c[1] * (wr - 0.05)); m.lookAt(0, 0, 0); root.add(m); }
      const kx = c[0] * (wr - 1.5), kz = c[1] * (wr - 1.5);
      const kurna = track(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.3, 20).translate(0, 0.15, 0), dark(0x241c38)));
      const rim = track(new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 24).rotateX(-Math.PI / 2).translate(0, 0.305, 0), addMat({ color: tint, opacity: 0.75 })));
      kurna.position.set(kx, 0, kz); rim.position.set(kx, 0, kz); root.add(kurna, rim);
      const tex = labelTexture(h); this._textures.push(tex);
      const lab = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      lab.scale.set(2.8, 1.2, 1); lab.position.set(c[0] * (wr - 0.6), 2.35, c[1] * (wr - 0.6)); root.add(lab);
      return { x: kx, z: kz, tint };
    });

    // buhar: halvetlerden merkeze akar, birleşerek akort olur
    const N = MAPPING.steam;
    this.steam = { u: new Float32Array(N), src: new Uint8Array(N), jit: new Float32Array(N * 3), pos: new Float32Array(N * 3), col: new Float32Array(N * 3) };
    for (let k = 0; k < N; k++) {
      this.steam.u[k] = Math.random(); this.steam.src[k] = k % 4;
      this.steam.jit[k * 3] = Math.random() * 2 - 1; this.steam.jit[k * 3 + 1] = Math.random(); this.steam.jit[k * 3 + 2] = Math.random() * 2 - 1;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.steam.pos, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('color', new THREE.BufferAttribute(this.steam.col, 3).setUsage(THREE.DynamicDrawUsage));
    const spr = softSprite(); this._textures.push(spr);
    this.steamPts = track(new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.3, map: spr, vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.steamPts.frustumCulled = false; root.add(this.steamPts);

    // ışık huzmeleri (son 8 saniye) + düşen damla
    const bt = beamTexture(); this._textures.push(bt);
    const bgeo = new THREE.CylinderGeometry(0.05, 0.42, 1, 16, 1, true).translate(0, -0.5, 0); this._disposables.push({ geometry: bgeo });
    this.beams = Array.from({ length: MAPPING.beams }, () => { const m = new THREE.Mesh(bgeo, addMat({ map: bt, opacity: 0 })); m.frustumCulled = false; root.add(m); this._disposables.push({ material: m.material }); return m; });
    const dropTex = softSprite(128); this._textures.push(dropTex);
    this.drop = track(new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    root.add(this.drop);
    this.setBeacon(0);
    return this;
  }

  setBeacon(idx) { this.idx = idx; }

  update(dt) {
    const s = this.series; if (!s || !this.holes) return;
    dt = Math.min(dt, 0.1); this._time += dt;
    const sm = s.smooth, idx = Math.min(this.idx, s.n - 1e-3), i0 = Math.floor(idx), frac = idx - i0;
    const k = 1 - Math.exp(-dt / 0.7);
    this.cur.att += (lin(sm.attention, idx) - this.cur.att) * k;
    this.cur.med += (lin(sm.meditation, idx) - this.cur.med) * k;
    this.cur.aro += (lin(sm.arousal, idx) - this.cur.aro) * k;

    // filgözleri: gelecek sönük, geçmiş iz bırakır, şimdiki parlak
    const ic = this.holes.instanceColor.array, b = this.base;
    for (let i = 0; i < s.n; i++) {
      if (i > i0) { ic[i * 3] = 0.07; ic[i * 3 + 1] = 0.06; ic[i * 3 + 2] = 0.14; continue; }
      const f = (0.28 + 0.72 * Math.exp(-(i0 - i) / 30)) * (i === i0 ? 1.7 : 1) * (s.valid[i] ? 1 : 0.6);
      ic[i * 3] = b[i * 3] * f; ic[i * 3 + 1] = b[i * 3 + 1] * f; ic[i * 3 + 2] = b[i * 3 + 2] * f;
    }
    this.holes.instanceColor.needsUpdate = true;

    // huzmeler
    const up = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3();
    this.beams.forEach((m, bi) => {
      const i = i0 - bi; if (i < 0) { m.visible = false; return; }
      m.visible = true;
      const ax = this.ap[i * 3], ay = this.ap[i * 3 + 1], az = this.ap[i * 3 + 2], F = beamFloor(ax, az);
      d.set(F.x - ax, F.y - ay, F.z - az); const len = d.length(); d.normalize();
      m.position.set(ax, ay, az); m.quaternion.setFromUnitVectors(up, d);
      const reach = lerp(0.35, 1, sm.attention[i]); m.scale.set(1, len * reach, 1);
      m.material.color.setRGB(b[i * 3], b[i * 3 + 1], b[i * 3 + 2]);
      m.material.opacity = (s.valid[i] ? 0.55 : 0.3) * Math.exp(-bi * 0.55) * (0.3 + 0.7 * sm.attention[i]);
    });

    // damla: sıradaki delikten göbek taşına, huzmesi boyunca düşer
    const ax = this.ap[i0 * 3], ay = this.ap[i0 * 3 + 1], az = this.ap[i0 * 3 + 2], F = beamFloor(ax, az), t = frac * frac;
    this.drop.position.set(lerp(ax, F.x, t), lerp(ay, F.y, t), lerp(az, F.z, t));
    this.drop.material.color.setRGB(b[i0 * 3] + 0.25, b[i0 * 3 + 1] + 0.25, b[i0 * 3 + 2] + 0.25);
    const ds = 0.18 + 0.4 * sm.attention[i0]; this.drop.scale.set(ds, ds, 1);

    // buhar
    const st = this.steam, N = st.u.length, speed = lerp(0.6, 1.6, this.cur.aro), rgb = [0, 0, 0];
    paletteAt(tone(this.cur.aro), rgb);
    for (let p = 0; p < N; p++) {
      let u = st.u[p] + (dt * speed) / 16; if (u > 1) u -= 1; st.u[p] = u;
      const h = this.halvets[st.src[p]], e = u * u * (3 - 2 * u), o = p * 3;
      const tx = st.jit[o] * 1.6, tz = st.jit[o + 2] * 1.6;
      st.pos[o] = lerp(h.x, tx, e) + Math.sin(this._time * 0.4 + p) * 0.12;
      st.pos[o + 1] = 0.4 + u * (0.8 + 5 * (0.4 + 0.6 * st.jit[o + 1])) + Math.sin(this._time * 0.3 + p * 1.7) * 0.1;
      st.pos[o + 2] = lerp(h.z, tz, e) + Math.cos(this._time * 0.35 + p) * 0.12;
      const m = Math.min(1, u * 1.4);
      st.col[o] = lerp(h.tint.r, rgb[0], m) * 0.8; st.col[o + 1] = lerp(h.tint.g, rgb[1], m) * 0.8; st.col[o + 2] = lerp(h.tint.b, rgb[2], m) * 0.8;
    }
    this.steamPts.geometry.attributes.position.needsUpdate = true;
    this.steamPts.geometry.attributes.color.needsUpdate = true;
    this.steamPts.material.opacity = 0.15 + 0.5 * this.cur.med;
  }

  startPose() { return { x: 0, z: 4.6, yawDeg: 0 }; }
  pointAt() { return { x: 0, z: 0, yaw: 0 }; }

  clear() {
    for (const o of this._disposables) { if (o.parent) o.parent.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }
    this._disposables = [];
    for (const t of this._textures) t.dispose();
    this._textures = []; this.holes = null; this.beams = []; this.drop = null; this.steamPts = null;
    while (this.root.children.length) this.root.remove(this.root.children[0]);
  }
  dispose() { this.clear(); if (this.root.parent) this.root.parent.remove(this.root); }
}
