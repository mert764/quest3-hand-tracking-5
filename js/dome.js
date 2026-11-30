// dome.js — ALEMBİK: kubbe/filgözü yerleşimi ve halvet verisi (saf matematik, THREE'siz; test edilir).
// Zaman → kubbede bir filgözü (altın açıyla, tepeden eteğe); yağlar → köşe halvetleri (EEG'den BAĞIMSIZ belge katmanı).

export const DOME = Object.freeze({ R: 6.5, cy: 2.8, thetaMax: (75 * Math.PI) / 180, golden: Math.PI * (3 - Math.sqrt(5)), beamPull: 0.35 });

export const wallRadius = (d = DOME) => d.R * Math.sin(d.thetaMax);
export const wallHeight = (d = DOME) => d.cy + d.R * Math.cos(d.thetaMax);

/** n delik: i. delik = i. saniye. Küre kapağı üzerinde eşit alanlı (Vogel/altın açı) dağılım. Dönüş: Float64Array [x,y,z,...] */
export function apertureLayout(n, d = DOME) {
  const pos = new Float64Array(n * 3);
  const c0 = Math.cos(d.thetaMax);
  for (let i = 0; i < n; i++) {
    const ct = 1 - ((i + 0.5) / n) * (1 - c0);
    const st = Math.sqrt(1 - ct * ct);
    const ph = i * d.golden;
    pos[i * 3] = d.R * st * Math.cos(ph);
    pos[i * 3 + 1] = d.cy + d.R * ct;
    pos[i * 3 + 2] = d.R * st * Math.sin(ph);
  }
  return pos;
}

/** Huzmenin zemindeki düştüğü nokta: delikten göbek taşına doğru çekilir. */
export const beamFloor = (x, z, d = DOME) => ({ x: x * d.beamPull, y: 0.3, z: z * d.beamPull });

/** Dört halvet = dört yağ. Açı: x = cos a, z = sin a (giriş z+ tarafında). tint yalnızca ayırt etmek için sönük bir ton. */
export const HALVETS = Object.freeze([
  { id: 'limon', name: 'LİMON', angleDeg: 225, tint: [0.95, 0.93, 0.55], lines: ['Rutaceae · kabuk', 'tipik: soğuk sıkım'] },
  { id: 'portakal', name: 'PORTAKAL', angleDeg: 315, tint: [0.96, 0.66, 0.36], lines: ['Rutaceae · kabuk', 'tipik: soğuk sıkım'] },
  { id: 'gul', name: 'GÜL', angleDeg: 45, tint: [0.94, 0.54, 0.68], lines: ['Rosaceae · taç yaprak', 'tipik: buhar damıtma'] },
  { id: 'badem', name: 'BADEM', angleDeg: 135, tint: [0.92, 0.87, 0.78], lines: ['Rosaceae · çekirdek', 'tatlı: taşıyıcı · acı: benzaldehit'] },
]);
export const HALVET_NOTE = 'tür / parti: Sage bilgisi bekleniyor';
