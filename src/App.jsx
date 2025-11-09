import { useEffect, useRef, useState } from 'react';

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import SceneInit from './lib/SceneInit';

function App() {
  // --- UI state & refs ---
  const [showPanel, setShowPanel] = useState(true);
  const [bodyColor, setBodyColor] = useState('#585656'); // default red-ish
  const modelRef = useRef(null);

  // --- Config states ---
  const [wheelColor, setWheelColor] = useState('#2b2b2b');
  const [pkgSport, setPkgSport] = useState(false);

  // --- Pricing-only options (no 3D changes) ---
  const [paintType, setPaintType] = useState('standard'); // standard | metallic | special
  const [wheelPkg, setWheelPkg] = useState('18'); // 18 | 19 | 20
  const [interior, setInterior] = useState('leatherette'); // leatherette | leather | alcantara
  const [techPack, setTechPack] = useState(false);
  const [audio, setAudio] = useState('standard'); // standard | bose
  const [sunroof, setSunroof] = useState(false);
  const [ceramicBrakes, setCeramicBrakes] = useState(false);
  const [warranty, setWarranty] = useState('none'); // none | 3y | 5y
  const [destFee] = useState(1250); // CHF fixed destination + docs
  const [promo, setPromo] = useState('');

  // Finance estimator
  const [downPayment, setDownPayment] = useState(20000); // CHF
  const [apr, setApr] = useState(3.9); // %
  const [term, setTerm] = useState(48); // months

  // Heuristic filter to avoid recoloring glass/tires/lights
  const shouldTintMaterial = (material, obj) => {
    const mName = (material?.name || '').toLowerCase();
    const oName = (obj?.name || '').toLowerCase();

    // Skip transparents and glow/emissive
    if (material.transparent && material.opacity < 0.98) return false;
    if (material.emissive && ((material.emissiveIntensity ?? 0) > 0.01 || (material.emissive?.r + material.emissive?.g + material.emissive?.b > 0.01))) return false;

    // Hard block non-body parts
    const blocked = ['glass','window','windshield','tyre','tire','wheel','rim','chrome','light','emiss','mirror','floor','ground','plane','shadow','glow','decal','text','logo'];
    if (blocked.some(t => mName.includes(t) || oName.includes(t))) return false;

    // Strong allow for body/paint panels
    const allow = ['paint','body','bodywork','carpaint','door','hood','bonnet','roof','fender','quarter','panel','bumper','trunk','boot','spoiler'];
    if (allow.some(t => mName.includes(t) || oName.includes(t))) return true;

    // Otherwise allow standard/physical materials that have color
    return !!material.color;
  };

  const applyColorToCar = (hex) => {
    const root = modelRef.current;
    if (!root) return;

    let count = 0;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m || !m.color) return;
        if (shouldTintMaterial(m, obj)) {
          m.color.set(hex);
          m.needsUpdate = true;
          count++;
        }
      });
    });

    // Fallback: if nothing was tinted, pick the biggest body panels by triangle count (excluding blocked tokens)
    if (count === 0) {
      const candidates = [];
      root.traverse((obj) => {
        if (!obj.isMesh) return;
        const oName = (obj.name || '').toLowerCase();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const triCount = obj.geometry?.index ? obj.geometry.index.count / 3 : (obj.geometry?.attributes?.position?.count || 0) / 3;
        const blocked = ['glass','window','windshield','tyre','tire','wheel','rim','chrome','light','emiss','mirror','floor','ground','plane','shadow','glow','decal','text','logo'];
        if (blocked.some(t => oName.includes(t))) return;
        mats.forEach((m) => {
          if (m && m.color) {
            candidates.push({ obj, mat: m, triCount });
          }
        });
      });
      candidates.sort((a, b) => b.triCount - a.triCount);
      const top = candidates.slice(0, 5);
      top.forEach(({ mat }) => { mat.color.set(hex); mat.needsUpdate = true; });
      // eslint-disable-next-line no-console
      console.log(`Fallback tinted top meshes: ${top.length}`);
    }
  };

  const applyWheelColor = (hex) => {
    const root = modelRef.current; if (!root) return;
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const oName = (obj.name || '').toLowerCase();
      mats.forEach((m) => {
        const mName = (m?.name || '').toLowerCase();
        // aim for rims, avoid tires
        const isRim = (oName.includes('rim') || oName.includes('wheel') || mName.includes('rim') || mName.includes('wheel'))
                      && !(oName.includes('tire') || oName.includes('tyre') || mName.includes('tire') || mName.includes('tyre'));
        if (isRim && m && m.color) {
          m.color.set(hex);
          if (typeof m.metalness === 'number') m.metalness = Math.max(m.metalness ?? 0.6, 0.6);
          if (typeof m.roughness === 'number') m.roughness = Math.min(m.roughness ?? 0.4, 0.4);
          m.needsUpdate = true;
        }
      });
    });
  };

  const formatCHF = (n) => new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF', maximumFractionDigits: 0 }).format(n);
  const computePrice = () => {
    const breakdown = [];
    const add = (label, amount) => { if (amount && amount !== 0) breakdown.push({ label, amount }); };

    const base = 120000; add('Base vehicle', base);

    // Paint type surcharge
    const paintMap = { standard: 0, metallic: 1200, special: 2800 };
    add(`Paint: ${paintType}`, paintMap[paintType] ?? 0);

    // Wheel package
    const wheelMap = { '18': 0, '19': 1800, '20': 3200 };
    add(`${wheelPkg}" wheel package`, wheelMap[wheelPkg] ?? 0);

    // Interior
    const interiorMap = { leatherette: 0, leather: 4500, alcantara: 3200 };
    add(`Interior: ${interior}`, interiorMap[interior] ?? 0);

    // Packages & options
    add('Sport package', pkgSport ? 3500 : 0);
    add('Driver assistance pack', techPack ? 2200 : 0);
    add('Premium audio (Bose)', audio === 'bose' ? 1900 : 0);
    add('Panoramic sunroof', sunroof ? 2000 : 0);
    add('Ceramic brakes', ceramicBrakes ? 7500 : 0);

    // Warranty
    const warrantyMap = { none: 0, '3y': 1200, '5y': 2000 };
    add(`Extended warranty (${warranty})`, warrantyMap[warranty] ?? 0);

    // Fixed destination + documentation
    add('Destination & documentation', destFee);

    // Subtotal
    const subtotal = breakdown.reduce((s, x) => s + x.amount, 0);

    // Promo
    let discount = 0;
    const code = promo.trim().toUpperCase();
    if (code === 'STUDENT5') discount = Math.min(subtotal * 0.05, 3000);
    if (code === 'BLACKFRIDAY') discount = Math.min(subtotal * 0.07, 5000);
    if (discount) breakdown.push({ label: `Promo (${code})`, amount: -Math.round(discount) });

    const total = Math.round(subtotal - discount);

    return { breakdown, total };
  };

  const computeMonthly = (price) => {
    const P = Math.max(0, price - downPayment);
    const r = (apr / 100) / 12; // monthly rate
    const n = term;
    if (r === 0) return P / n;
    return (P * r) / (1 - Math.pow(1 + r, -n));
  };

  const exportConfig = () => {
    const cfg = {
      bodyColor, wheelColor, paintType, wheelPkg, interior, techPack, audio, sunroof, ceramicBrakes, pkgSport, warranty,
      promo, destFee, finance: { downPayment, apr, term }
    };
    const blob = new Blob([JSON.stringify(cfg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'config.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = async () => {
    const { breakdown, total } = computePrice();
    const lines = [ 'Car Configuration Summary', '---------------------------', ...breakdown.map(x => `${x.label}: ${formatCHF(x.amount)}`), `TOTAL: ${formatCHF(total)}` ];
    try { await navigator.clipboard.writeText(lines.join('\n')); alert('Summary copied to clipboard!'); } catch { alert('Could not copy.'); }
  };

  useEffect(() => {
    const test = new SceneInit('myThreeJsCanvas');
    test.initialize();
    test.animate();


    const glftLoader = new GLTFLoader();
    glftLoader.load('/assets/1975_porsche_911/scene.gltf', (gltfScene) => {
      const root = gltfScene.scene;
      // position/scale
      root.rotation.y = Math.PI / 8;
      root.position.y = 3;
      root.scale.set(10, 10, 10);
      modelRef.current = root;
      test.scene.add(root);
      // apply initial color
      applyColorToCar(bodyColor);
      // Some models finish setting up materials on the next frame; re-apply once
      requestAnimationFrame(() => applyColorToCar(bodyColor));
      applyWheelColor(wheelColor);
    });
  }, []);

  return (
    <div>
      <canvas id="myThreeJsCanvas" />

      {/* Floating glass panel */}
      <div
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 10,
        }}
      >
        {showPanel ? (
          <div
            style={{
              minWidth: 240,
              padding: 32,
              borderRadius: 22,
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.35)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.25)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              color: '#111',
              fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <strong style={{ color: '#111',fontSize: 24 }}>Car Configurator</strong>
              <button
                onClick={() => setShowPanel(false)}
                style={{
                  border: 'none',
                  background: 'rgba(0,0,0,0.05)',
                  padding: '6px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                }}
                title="Minimize"
              >
                –
              </button>
            </div>

            <h3>Body Color</h3>
            <label style={{ fontSize: 12, color: '#222' }}>Choose a color for the body</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <input
                type="color"
                value={bodyColor}
                onChange={(e) => {
                  const val = e.target.value;
                  setBodyColor(val);
                  applyColorToCar(val);
                }}
                style={{ width: 40, height: 32, border: 'none', background: 'transparent', cursor: 'pointer' }}
              />
              <input
                type="text"
                value={bodyColor}
                onChange={(e) => {
                  const val = e.target.value;
                  setBodyColor(val);
                  applyColorToCar(val);
                }}
                style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}
              />
            </div>

            <div style={{ fontSize: 11, color: '#444', marginTop: 10 }}>Tip: try glossy reds (#d01010) or deep blues (#1020d0)</div>

            <h3 style={{ marginTop: 14 }}>Paint Type</h3>
            <select value={paintType} onChange={(e) => setPaintType(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}>
              <option value="standard">Standard (CHF 0)</option>
              <option value="metallic">Metallic (+CHF 1’200)</option>
              <option value="special">Special (+CHF 2’800)</option>
            </select>

            <h3 style={{ marginTop: 18 }}>Wheels</h3>
            <label style={{ fontSize: 12, color: '#222' }}>Rim color</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 6 }}>
              <input
                type="color"
                value={wheelColor}
                onChange={(e) => { const val = e.target.value; setWheelColor(val); applyWheelColor(val); }}
                style={{ width: 40, height: 32, border: 'none', background: 'transparent', cursor: 'pointer' }}
              />
              <input
                type="text"
                value={wheelColor}
                onChange={(e) => { const val = e.target.value; setWheelColor(val); applyWheelColor(val); }}
                style={{ flex: 1, padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}
              />
            </div>
            <div style={{ marginTop: 8 }}>
              <label style={{ fontSize: 12, color: '#222' }}>Wheel package</label>
              <select value={wheelPkg} onChange={(e) => setWheelPkg(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}>
                <option value="18">18" Standard (CHF 0)</option>
                <option value="19">19" Sport (+CHF 1’800)</option>
                <option value="20">20" Performance (+CHF 3’200)</option>
              </select>
            </div>

            <h3 style={{ marginTop: 18 }}>Interior</h3>
            <select value={interior} onChange={(e) => setInterior(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}>
              <option value="leatherette">Leatherette (CHF 0)</option>
              <option value="leather">Full Leather (+CHF 4’500)</option>
              <option value="alcantara">Alcantara (+CHF 3’200)</option>
            </select>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
              <input type="checkbox" checked={techPack} onChange={(e) => setTechPack(e.target.checked)} />
              Driver Assistance Pack (+CHF 2’200)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <input type="checkbox" checked={sunroof} onChange={(e) => setSunroof(e.target.checked)} />
              Panoramic Sunroof (+CHF 2’000)
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
              <input type="checkbox" checked={ceramicBrakes} onChange={(e) => setCeramicBrakes(e.target.checked)} />
              Ceramic Brakes (+CHF 7’500)
            </label>
            <div style={{ marginTop: 6 }}>
              <label style={{ fontSize: 12, color: '#222' }}>Audio</label>
              <select value={audio} onChange={(e) => setAudio(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}>
                <option value="standard">Standard (CHF 0)</option>
                <option value="bose">Bose (+CHF 1’900)</option>
              </select>
            </div>
            <div style={{ marginTop: 6 }}>
              <label style={{ fontSize: 12, color: '#222' }}>Extended Warranty</label>
              <select value={warranty} onChange={(e) => setWarranty(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}>
                <option value="none">None</option>
                <option value="3y">3 years (+CHF 1’200)</option>
                <option value="5y">5 years (+CHF 2’000)</option>
              </select>
            </div>

            <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
              <input
                placeholder="Promo code (STUDENT5 / BLACKFRIDAY)"
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                style={{ flex: 1, padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(0,0,0,0.15)' }}
              />
            </div>

            <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid rgba(0,0,0,0.1)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ color: '#333' }}>Total</span>
              <strong style={{ fontSize: 22 }}>{formatCHF(computePrice().total)}</strong>
            </div>

            <details style={{ marginTop: 10 }}>
              <summary>Show price breakdown</summary>
              <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                {computePrice().breakdown.map((line, i) => (
                  <li key={i} style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{line.label}</span>
                    <span>{formatCHF(line.amount)}</span>
                  </li>
                ))}
              </ul>
            </details>

            <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px dashed rgba(0,0,0,0.15)' }}>
              <h3 style={{ margin: 0 }}>Finance Estimator</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 8, alignItems: 'center', marginTop: 8 }}>
                <label>Down payment</label>
                <input type="number" value={downPayment} onChange={(e) => setDownPayment(parseInt(e.target.value||'0',10))} />
                <label>APR (%)</label>
                <input type="number" step={0.1} value={apr} onChange={(e) => setApr(parseFloat(e.target.value||'0'))} />
                <label>Term (months)</label>
                <input type="number" value={term} onChange={(e) => setTerm(parseInt(e.target.value||'0',10))} />
              </div>
              <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
                <span>Estimated monthly</span>
                <strong>{formatCHF(Math.round(computeMonthly(computePrice().total)))}</strong>
              </div>
            </div>

            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button onClick={exportConfig} style={{ padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}>Export JSON</button>
              <button onClick={copySummary} style={{ padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}>Copy Summary</button>
              <button onClick={() => { setPromo(''); setDownPayment(20000); setApr(3.9); setTerm(48); setPaintType('standard'); setWheelPkg('18'); setInterior('leatherette'); setTechPack(false); setAudio('standard'); setSunroof(false); setCeramicBrakes(false); setWarranty('none'); setPkgSport(false); }} style={{ padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}>Reset Options</button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowPanel(true)}
            style={{
              padding: '10px 12px',
              borderRadius: 999,
              border: '1px solid rgba(255,255,255,0.35)',
              background: 'rgba(255,255,255,0.12)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              boxShadow: '0 6px 24px rgba(0,0,0,0.2)',
              cursor: 'pointer',
            }}
            title="Open car Configurator"
          >
            Car Configurator
          </button>
        )}
      </div>
    </div>
  );
}

export default App;
