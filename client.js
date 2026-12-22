/**
 * Composer snow & frost effect — browser half.
 *
 * Recreates a frosted winter glass input card for DeepSeek Harness:
 * - Semi-transparent frosted glass card surface with smooth light-to-dark
 *   edge shading and backdrop blur (`data-dsh-snow-glass`).
 * - Procedural crystalline hoarfrost (mist gradients + branching ice needles +
 *   fine ice speckle dust) cached on an offscreen canvas around the inner
 *   corners while keeping the typing center crisp and clear.
 * - Outer snow canvas above `[data-composer-card]` with crisp falling dots
 *   and an organic bumpy snow cap resting right on top of the rounded border.
 * - Compact snowflake popover in `conversation.input.right` to toggle the
 *   effect, pick density, toggle snow drift / mouse breeze, and tune glass
 *   transparency & frost intensity live.
 */
window.__ModuleLoader__.load({
  id: '@local/composer-snow',
  factory(require) {
    const React = require('react');
    const { createPortal } = require('react-dom');

    const NS = 'composerSnow';
    const STORAGE_KEY = 'dsh.composer-snow.v1';
    const PANEL_WIDTH = 248;
    const CAP_TOP_PAD = 44;
    const CAP_HEIGHT = 54;

    const DENSITY_CONFIG = {
      light: { count: 16, speedScale: 0.78, driftCap: 4.0 },
      medium: { count: 28, speedScale: 1.0, driftCap: 5.5 },
      heavy: { count: 48, speedScale: 1.24, driftCap: 7.2 },
    };

    const DEFAULT_SETTINGS = {
      enabled: true,
      density: 'medium',
      accumulation: true,
      breeze: true,
      frost: 0.85,
      opacity: 0.72,
    };

    const en = {
      'trigger.aria': 'Snow effect settings',
      'trigger.title': 'Composer snow & frost',
      'panel.title': 'Composer snow',
      'toggle.on': 'On',
      'toggle.off': 'Off',
      'field.density': 'Density',
      'density.light': 'Light',
      'density.medium': 'Medium',
      'density.heavy': 'Heavy',
      'field.opacity': 'Transparency',
      'field.frost': 'Corner frost',
      'field.accumulation': 'Top snow cap',
      'field.breeze': 'Mouse breeze',
      'note.reducedMotion': 'Paused while Reduce Motion is enabled in system settings.',
    };

    const zh = {
      'trigger.aria': '输入框下雪设置',
      'trigger.title': '输入框下雪与霜冻',
      'panel.title': '输入框下雪',
      'toggle.on': '开启',
      'toggle.off': '关闭',
      'field.density': '雪量',
      'density.light': '轻雪',
      'density.medium': '中雪',
      'density.heavy': '大雪',
      'field.opacity': '背景透明度',
      'field.frost': '边角霜冻',
      'field.accumulation': '顶部积雪',
      'field.breeze': '鼠标微风',
      'note.reducedMotion': '系统已开启“减少动态效果”，当前保持静止。',
    };

    const CSS = [
      /* Frosted translucent card surface with smooth edge-to-center light/dark transition */
      '[data-composer-card][data-dsh-snow-glass="true"]{',
      '  -webkit-backdrop-filter:blur(14px) saturate(1.16);',
      '  backdrop-filter:blur(14px) saturate(1.16);',
      '  transition:background 220ms ease,box-shadow 220ms ease;',
      '}',
      'body[data-ds-dark-theme] [data-composer-card][data-dsh-snow-glass="true"]{',
      '  background:linear-gradient(180deg,',
      '    rgba(40,46,56,var(--dsh-snow-bg-top,0.68)) 0%,',
      '    rgba(22,25,31,var(--dsh-snow-bg-mid,0.74)) 38%,',
      '    rgba(16,18,22,var(--dsh-snow-bg-bot,0.82)) 100%) !important;',
      '  --dsw-elevation-stroke-color:rgba(198,222,252,var(--dsh-snow-stroke,0.28));',
      '  box-shadow:',
      '    inset 0 1px 0 rgba(226,239,255,0.26),',
      '    inset 0 -1px 0 rgba(182,210,245,0.12),',
      '    inset 0 0 28px rgba(175,208,248,var(--dsh-snow-inner-glow,0.09)),',
      '    var(--dsw-elevation-soft) !important;',
      '}',
      'body:not([data-ds-dark-theme]) [data-composer-card][data-dsh-snow-glass="true"]{',
      '  background:linear-gradient(180deg,',
      '    rgba(232,242,255,var(--dsh-snow-bg-top,0.68)) 0%,',
      '    rgba(250,253,255,var(--dsh-snow-bg-mid,0.76)) 42%,',
      '    rgba(228,240,254,var(--dsh-snow-bg-bot,0.82)) 100%) !important;',
      '  --dsw-elevation-stroke-color:rgba(128,172,224,var(--dsh-snow-stroke,0.42));',
      '  box-shadow:',
      '    inset 0 1px 0 rgba(255,255,255,0.92),',
      '    inset 0 -1px 0 rgba(132,176,228,0.22),',
      '    inset 0 0 26px rgba(132,182,238,var(--dsh-snow-inner-glow,0.16)),',
      '    var(--dsw-elevation-soft) !important;',
      '}',
      /* Inner frost & subtle falling snow layer (clipped to card radius) */
      '.dsh-snow-canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;',
      'pointer-events:none;z-index:0;display:block;transition:opacity 240ms ease}',
      /* Outer snow cap + falling specks above the card top border */
      '.dsh-snow-cap-canvas{position:absolute;left:0;right:0;top:-' + CAP_TOP_PAD + 'px;',
      'width:100%;height:' + CAP_HEIGHT + 'px;pointer-events:none;z-index:2;display:block;',
      'transition:opacity 240ms ease}',
      '.dsh-snow-canvas-hidden{opacity:0}',
      /* Claude theme (dsh-claude-style) adaptation — keep native DSH untouched */
      'body[data-dsh-claude-style][data-dsh-claude-composer-active] [data-composer-card][data-dsh-snow-glass="true"]{',
      '  border-color:rgba(198,222,252,var(--dsh-snow-stroke,0.28)) !important;',
      '}',
      'body[data-dsh-claude-style][data-dsh-claude-composer-active]:not([data-ds-dark-theme]) [data-composer-card][data-dsh-snow-glass="true"]{',
      '  border-color:rgba(128,172,224,var(--dsh-snow-stroke,0.42)) !important;',
      '}',
      /* Let inner frost & falling snow show continuously behind Claude theme's rounded input box */
      'body[data-dsh-claude-style][data-dsh-claude-composer-active] [data-composer-card][data-dsh-snow-glass="true"] [data-input-scroll]{',
      '  background:transparent !important;',
      '  box-shadow:none !important;',
      '  border-color:rgba(198,222,252,0.18) !important;',
      '}',
      'body[data-dsh-claude-style][data-dsh-claude-composer-active]:not([data-ds-dark-theme]) [data-composer-card][data-dsh-snow-glass="true"] [data-input-scroll]{',
      '  border-color:rgba(128,172,224,0.32) !important;',
      '}',
      /* Align snow cap canvas with Claude theme's outer card top border */
      'body[data-dsh-claude-style][data-dsh-claude-composer-active] [data-composer-card] > .dsh-snow-cap-canvas{',
      '  z-index:3;',
      '}',
      'body[data-dsh-claude-style] .dsh-snow-trigger{',
      '  flex:0 0 auto;',
      '  width:var(--dsh-claude-footer-control-height,28px);',
      '  height:var(--dsh-claude-footer-control-height,28px);',
      '  border-radius:6px;',
      '}',
      /* Toolbar trigger button */
      '.dsh-snow-trigger{display:inline-flex;align-items:center;justify-content:center;',
      'width:28px;height:28px;padding:0;border:none;border-radius:var(--dsw-radius-sm);outline:none;',
      'background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;',
      'transition:background 120ms ease,color 120ms ease}',
      '@media (hover:hover){.dsh-snow-trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}',
      '.dsh-snow-trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#3b82f6))}',
      '.dsh-snow-trigger-on{color:var(--dsw-alias-state-business-primary,#3b82f6)}',
      /* Popover panel — explicit high-contrast surfaces for both dark & light themes */
      '.dsh-snow-popover{position:fixed;z-index:1100;box-sizing:border-box;padding:13px 14px 12px;',
      'border-radius:var(--dsw-radius-md,12px);',
      '-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);',
      'font-size:12px;line-height:18px;',
      'animation:dsh-snow-in 160ms cubic-bezier(.22,.61,.36,1)}',
      'body[data-ds-dark-theme] .dsh-snow-popover{',
      '  --sn-bg:rgba(22,26,33,0.96);',
      '  --sn-border:rgba(200,222,248,0.16);',
      '  --sn-shadow:0 12px 32px rgba(0,0,0,0.52),0 2px 8px rgba(0,0,0,0.34);',
      '  --sn-title:#f4f7fc;',
      '  --sn-label:#b8c4d6;',
      '  --sn-text:#e2e8f2;',
      '  --sn-val:#f0f4fa;',
      '  --sn-muted:#94a3b8;',
      '  --sn-accent:var(--dsw-alias-state-business-primary,#3b82f6);',
      '  --sn-accent-bg:rgba(59,130,246,0.22);',
      '  --sn-accent-border:rgba(96,165,250,0.75);',
      '  --sn-accent-text:#ffffff;',
      '  --sn-seg-bg:rgba(255,255,255,0.05);',
      '  --sn-seg-hover:rgba(255,255,255,0.10);',
      '  --sn-seg-border:rgba(255,255,255,0.12);',
      '  --sn-track:rgba(255,255,255,0.18);',
      '  --sn-pill-off-bg:rgba(255,255,255,0.08);',
      '  --sn-pill-off-border:rgba(255,255,255,0.18);',
      '  --sn-pill-off-text:#d6deea;',
      '}',
      'body:not([data-ds-dark-theme]) .dsh-snow-popover{',
      '  --sn-bg:rgba(255,255,255,0.97);',
      '  --sn-border:rgba(15,23,42,0.12);',
      '  --sn-shadow:0 12px 30px rgba(15,23,42,0.14),0 2px 6px rgba(15,23,42,0.08);',
      '  --sn-title:#0f172a;',
      '  --sn-label:#475569;',
      '  --sn-text:#1e293b;',
      '  --sn-val:#0f172a;',
      '  --sn-muted:#64748b;',
      '  --sn-accent:var(--dsw-alias-state-business-primary,#2563eb);',
      '  --sn-accent-bg:rgba(37,99,235,0.10);',
      '  --sn-accent-border:rgba(37,99,235,0.65);',
      '  --sn-accent-text:#1d4ed8;',
      '  --sn-seg-bg:rgba(15,23,42,0.03);',
      '  --sn-seg-hover:rgba(15,23,42,0.07);',
      '  --sn-seg-border:rgba(15,23,42,0.12);',
      '  --sn-track:rgba(15,23,42,0.14);',
      '  --sn-pill-off-bg:rgba(15,23,42,0.05);',
      '  --sn-pill-off-border:rgba(15,23,42,0.16);',
      '  --sn-pill-off-text:#334155;',
      '}',
      '.dsh-snow-popover{background:var(--sn-bg);border:1px solid var(--sn-border);box-shadow:var(--sn-shadow);color:var(--sn-text)}',
      '@keyframes dsh-snow-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}',
      '.dsh-snow-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px}',
      '.dsh-snow-title{font-size:13px;font-weight:600;color:var(--sn-title)}',
      '.dsh-snow-pill{padding:3px 11px;border:1px solid var(--sn-pill-off-border);border-radius:999px;',
      'background:var(--sn-pill-off-bg);color:var(--sn-pill-off-text);font-family:inherit;font-size:11px;',
      'line-height:16px;font-weight:600;cursor:pointer;transition:background 120ms ease,color 120ms ease,border-color 120ms ease}',
      '.dsh-snow-pill-on{background:var(--sn-accent);border-color:var(--sn-accent);color:#ffffff}',
      '.dsh-snow-section{margin-top:10px}',
      '.dsh-snow-label-row{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}',
      '.dsh-snow-label{display:block;font-size:11px;line-height:16px;font-weight:500;color:var(--sn-label)}',
      '.dsh-snow-val{font-size:11px;line-height:16px;font-weight:600;color:var(--sn-val);font-variant-numeric:tabular-nums}',
      '.dsh-snow-range{-webkit-appearance:none;appearance:none;width:100%;height:4px;margin:6px 0 4px;',
      'border-radius:999px;background:var(--sn-track);outline:none;cursor:pointer;accent-color:var(--sn-accent)}',
      '.dsh-snow-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;',
      'border-radius:50%;background:#ffffff;border:2px solid var(--sn-accent);',
      'box-shadow:0 1px 4px rgba(0,0,0,0.35);cursor:pointer;transition:transform 100ms ease}',
      '.dsh-snow-range::-webkit-slider-thumb:hover{transform:scale(1.1)}',
      '.dsh-snow-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px var(--sn-accent-bg)}',
      '.dsh-snow-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:4px}',
      '.dsh-snow-seg-btn{padding:5px 0;border:1px solid var(--sn-seg-border);border-radius:var(--dsw-radius-sm,8px);',
      'background:var(--sn-seg-bg);color:var(--sn-text);font-family:inherit;font-size:11px;font-weight:500;',
      'line-height:16px;cursor:pointer;transition:background 120ms ease,color 120ms ease,border-color 120ms ease}',
      '@media (hover:hover){.dsh-snow-seg-btn:hover:not(.dsh-snow-seg-btn-on){background:var(--sn-seg-hover)}}',
      '.dsh-snow-seg-btn-on{background:var(--sn-accent-bg);border-color:var(--sn-accent-border);color:var(--sn-accent-text);font-weight:600}',
      '.dsh-snow-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;',
      'padding:2px 0;cursor:pointer;user-select:none;color:var(--sn-text);font-size:12px;font-weight:500}',
      '.dsh-snow-row input{accent-color:var(--sn-accent);width:14px;height:14px;margin:0;cursor:pointer}',
      '.dsh-snow-note{margin:8px 0 0;font-size:11px;line-height:15px;color:var(--sn-muted)}',
      '@media (prefers-reduced-motion:reduce){.dsh-snow-popover{animation:none}.dsh-snow-canvas,.dsh-snow-cap-canvas{transition:none}}',
    ].join('\n');

    function clamp01(value, fallback) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
      return Math.max(0, Math.min(1, value));
    }

    function loadSettings() {
      try {
        if (typeof localStorage === 'undefined') return { ...DEFAULT_SETTINGS };
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS };
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS };
        const density = Object.prototype.hasOwnProperty.call(DENSITY_CONFIG, parsed.density)
          ? parsed.density
          : DEFAULT_SETTINGS.density;
        return {
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_SETTINGS.enabled,
          density,
          accumulation: typeof parsed.accumulation === 'boolean' ? parsed.accumulation : DEFAULT_SETTINGS.accumulation,
          breeze: typeof parsed.breeze === 'boolean' ? parsed.breeze : DEFAULT_SETTINGS.breeze,
          frost: clamp01(parsed.frost, DEFAULT_SETTINGS.frost),
          opacity: clamp01(parsed.opacity, DEFAULT_SETTINGS.opacity),
        };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    }

    function saveSettings(settings) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        }
      } catch {
        // Ignore storage quota or privacy errors.
      }
    }

    function createStore() {
      let state = loadSettings();
      const listeners = new Set();
      return {
        get: () => state,
        update(patch) {
          state = { ...state, ...patch };
          saveSettings(state);
          for (const listener of [...listeners]) {
            try {
              listener(state);
            } catch (error) {
              console.error('composer-snow: listener failed', error);
            }
          }
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
        dispose() {
          listeners.clear();
        },
      };
    }

    function isDarkTheme() {
      return typeof document !== 'undefined' && document.body !== null && document.body.hasAttribute('data-ds-dark-theme');
    }

    function prefersReducedMotion() {
      return typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function rand(min, max) {
      return min + Math.random() * (max - min);
    }

    /** Deterministic pseudo-random generator so frost patterns stay calm across resizes. */
    function mulberry32(seed) {
      let a = seed >>> 0;
      return function next() {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /**
     * Paints crystalline corner hoarfrost (mist gradient + branching fern-like
     * ice needles + fine speckle dust) onto a cached offscreen canvas.
     */
    function buildFrostTexture(width, height, dpr, dark, intensity) {
      if (typeof document === 'undefined' || width <= 0 || height <= 0 || intensity <= 0.01) {
        return null;
      }
      const off = document.createElement('canvas');
      off.width = Math.max(1, Math.round(width * dpr));
      off.height = Math.max(1, Math.round(height * dpr));
      const ctx = off.getContext('2d');
      if (ctx === null) return null;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rng = mulberry32(20261220);
      const baseRgb = dark ? '220, 236, 255' : '116, 162, 214';
      const brightRgb = dark ? '242, 249, 255' : '255, 255, 255';
      const maxCorner = Math.min(height * 1.15, Math.max(76, width * 0.22));

      const corners = [
        { x: 0, y: height, angleBase: -Math.PI * 0.24, spread: 0.95, scale: 1.08, seedWeight: 1.0 },
        { x: width, y: height, angleBase: -Math.PI * 0.76, spread: 0.95, scale: 1.05, seedWeight: 0.96 },
        { x: width, y: 0, angleBase: Math.PI * 0.78, spread: 0.92, scale: 0.92, seedWeight: 0.92 },
        { x: 0, y: 0, angleBase: Math.PI * 0.22, spread: 0.85, scale: 0.65, seedWeight: 0.52 },
      ];

      // 1. Soft radial mist glow from each corner fading to crystal-clear center
      for (let c = 0; c < corners.length; c += 1) {
        const corner = corners[c];
        const r = maxCorner * corner.scale;
        const grad = ctx.createRadialGradient(corner.x, corner.y, 0, corner.x, corner.y, r);
        const a0 = (dark ? 0.26 : 0.30) * intensity * corner.seedWeight;
        const a1 = (dark ? 0.10 : 0.13) * intensity * corner.seedWeight;
        grad.addColorStop(0, 'rgba(' + baseRgb + ', ' + a0.toFixed(3) + ')');
        grad.addColorStop(0.42, 'rgba(' + baseRgb + ', ' + a1.toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(' + baseRgb + ', 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Subtle frosted rim along the top & side inner borders
      const sideWidth = Math.min(28, width * 0.05);
      const leftGrad = ctx.createLinearGradient(0, 0, sideWidth, 0);
      leftGrad.addColorStop(0, 'rgba(' + baseRgb + ', ' + ((dark ? 0.12 : 0.14) * intensity).toFixed(3) + ')');
      leftGrad.addColorStop(1, 'rgba(' + baseRgb + ', 0)');
      ctx.fillStyle = leftGrad;
      ctx.fillRect(0, 0, sideWidth, height);

      const rightGrad = ctx.createLinearGradient(width, 0, width - sideWidth, 0);
      rightGrad.addColorStop(0, 'rgba(' + baseRgb + ', ' + ((dark ? 0.16 : 0.18) * intensity).toFixed(3) + ')');
      rightGrad.addColorStop(1, 'rgba(' + baseRgb + ', 0)');
      ctx.fillStyle = rightGrad;
      ctx.fillRect(width - sideWidth, 0, sideWidth, height);

      const topGrad = ctx.createLinearGradient(0, 0, 0, 14);
      topGrad.addColorStop(0, 'rgba(' + brightRgb + ', ' + ((dark ? 0.14 : 0.36) * intensity).toFixed(3) + ')');
      topGrad.addColorStop(1, 'rgba(' + brightRgb + ', 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, 14);

      // 3. Branching frost crystal needles / window-frost feathers
      const drawBranch = (x, y, angle, len, depth, alphaScale) => {
        if (depth <= 0 || len < 3.5) return;
        const x2 = x + Math.cos(angle) * len;
        const y2 = y + Math.sin(angle) * len;
        const a = (dark ? 0.24 : 0.32) * intensity * alphaScale * (depth / 3);
        ctx.strokeStyle = 'rgba(' + brightRgb + ', ' + Math.min(0.65, a).toFixed(3) + ')';
        ctx.lineWidth = depth >= 3 ? 0.9 : 0.55;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Fine crystalline barbs along the needle
        const subCount = depth >= 3 ? 3 : 2;
        for (let i = 1; i <= subCount; i += 1) {
          const t = (i / (subCount + 1)) * (0.75 + rng() * 0.2);
          const bx = x + (x2 - x) * t;
          const by = y + (y2 - y) * t;
          const side = rng() < 0.5 ? -1 : 1;
          const subAngle = angle + side * (0.38 + rng() * 0.42);
          const subLen = len * (0.32 + rng() * 0.26);
          drawBranch(bx, by, subAngle, subLen, depth - 1, alphaScale * 0.78);
        }
      };

      ctx.lineCap = 'round';
      for (let c = 0; c < corners.length; c += 1) {
        const corner = corners[c];
        const branchCount = Math.round(7 * corner.seedWeight + 2);
        for (let i = 0; i < branchCount; i += 1) {
          const offsetAlong = (rng() - 0.15) * 44 * corner.scale;
          const ox = corner.x === 0 ? Math.max(0, offsetAlong * 0.85) : Math.min(width, width - Math.max(0, offsetAlong * 0.85));
          const oy = corner.y === 0 ? Math.max(0, rng() * 20) : Math.min(height, height - Math.max(0, rng() * 22));
          const angle = corner.angleBase + (rng() - 0.5) * corner.spread;
          const len = (24 + rng() * 44) * corner.scale;
          drawBranch(ox, oy, angle, len, rng() < 0.55 ? 3 : 2, corner.seedWeight * (0.65 + rng() * 0.55));
        }
      }

      // 4. Fine crystalline speckle dust clustered near the frosted corners
      for (let c = 0; c < corners.length; c += 1) {
        const corner = corners[c];
        const speckCount = Math.round(135 * corner.seedWeight);
        const radiusMax = maxCorner * corner.scale * 0.92;
        for (let i = 0; i < speckCount; i += 1) {
          // Bias distance strongly toward the corner
          const d = Math.pow(rng(), 1.9) * radiusMax;
          const a = corner.angleBase + (rng() - 0.5) * 1.65;
          const sx = corner.x + Math.cos(a) * d;
          const sy = corner.y + Math.sin(a) * d;
          if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
          const fade = Math.max(0, 1 - d / radiusMax);
          const sa = (dark ? 0.55 : 0.48) * intensity * fade * (0.35 + rng() * 0.65);
          const sr = rng() < 0.85 ? 0.65 + rng() * 0.65 : 1.3 + rng() * 0.55;
          ctx.fillStyle = 'rgba(' + brightRgb + ', ' + Math.min(0.75, sa).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(sx, sy, sr, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      return off;
    }

    function createTopFlake(width, spawnAtTop) {
      return {
        x: rand(6, Math.max(width - 6, 8)),
        y: spawnAtTop ? rand(-10, 0) : rand(0, CAP_TOP_PAD),
        radius: rand(0.9, 2.0),
        speed: rand(12, 24),
        alpha: rand(0.45, 0.9),
        swayAmp: rand(4, 11),
        swayFreq: rand(0.6, 1.4),
        phase: rand(0, Math.PI * 2),
      };
    }

    function createInnerFlake(width, height, spawnAtTop) {
      const far = Math.random() < 0.65;
      return {
        x: rand(0, Math.max(width, 1)),
        y: spawnAtTop ? rand(-12, -2) : rand(0, Math.max(height, 1)),
        radius: far ? rand(0.8, 1.4) : rand(1.4, 2.2),
        speed: far ? rand(10, 18) : rand(16, 28),
        alpha: far ? rand(0.16, 0.30) : rand(0.28, 0.46),
        swayAmp: far ? rand(6, 12) : rand(10, 20),
        swayFreq: rand(0.45, 1.1),
        phase: rand(0, Math.PI * 2),
      };
    }

    function applyCardGlassVars(card, settings) {
      if (!settings.enabled) {
        card.removeAttribute('data-dsh-snow-glass');
        card.style.removeProperty('--dsh-snow-bg-top');
        card.style.removeProperty('--dsh-snow-bg-mid');
        card.style.removeProperty('--dsh-snow-bg-bot');
        card.style.removeProperty('--dsh-snow-stroke');
        card.style.removeProperty('--dsh-snow-inner-glow');
        return;
      }
      // `opacity` in [0, 1]: 0.72 gives balanced translucent glass; lower = more see-through.
      const base = 0.28 + settings.opacity * 0.64; // range 0.28..0.92
      const top = Math.max(0.22, base - 0.08);
      const mid = base;
      const bot = Math.min(0.95, base + 0.08);
      const stroke = 0.14 + settings.frost * 0.24;
      const glow = 0.03 + settings.frost * 0.11;
      card.setAttribute('data-dsh-snow-glass', 'true');
      card.style.setProperty('--dsh-snow-bg-top', top.toFixed(3));
      card.style.setProperty('--dsh-snow-bg-mid', mid.toFixed(3));
      card.style.setProperty('--dsh-snow-bg-bot', bot.toFixed(3));
      card.style.setProperty('--dsh-snow-stroke', stroke.toFixed(3));
      card.style.setProperty('--dsh-snow-inner-glow', glow.toFixed(3));
    }

    function getCardCornerRadius(card, height) {
      try {
        const raw = getComputedStyle(card).borderTopLeftRadius;
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          return Math.min(parsed, height * 0.5);
        }
      } catch {
        // Fallback below.
      }
      return Math.min(20, height * 0.4);
    }

    function attachCard(card, store) {
      const innerCanvas = document.createElement('canvas');
      innerCanvas.className = 'dsh-snow-canvas';
      innerCanvas.setAttribute('aria-hidden', 'true');
      card.insertBefore(innerCanvas, card.firstChild);

      const capCanvas = document.createElement('canvas');
      capCanvas.className = 'dsh-snow-cap-canvas';
      capCanvas.setAttribute('aria-hidden', 'true');
      card.insertBefore(capCanvas, innerCanvas.nextSibling);

      const innerCtx = innerCanvas.getContext('2d');
      const capCtx = capCanvas.getContext('2d');
      if (innerCtx === null || capCtx === null) {
        innerCanvas.remove();
        capCanvas.remove();
        return () => {};
      }

      let width = 0;
      let height = 0;
      let radius = 18;
      let dpr = 1;
      let topFlakes = [];
      let innerFlakes = [];
      let capProfile = [];
      let frostCache = null;
      let frostCacheKey = '';
      let time = 0;
      let lastTs = 0;
      let rafId = 0;
      let disposed = false;
      let pointer = { x: 0, y: 0, vx: 0, active: false, lastX: 0 };

      const rebuildCapProfile = () => {
        const count = Math.max(40, Math.round(Math.max(width, 200) / 7));
        const rng = mulberry32(99117);
        capProfile = new Array(count);
        for (let i = 0; i < count; i += 1) {
          const u = i / (count - 1);
          const ridge = 0.55 + 0.25 * Math.sin(u * Math.PI * 5 + 0.6) + 0.2 * Math.sin(u * Math.PI * 13);
          const bump = rng() * 0.6;
          capProfile[i] = Math.min(1, ridge * 0.72 + bump * 0.38);
        }
        // Smooth once so it reads as soft wind-packed snow rather than sawtooth noise.
        const smoothed = capProfile.slice();
        for (let i = 1; i < count - 1; i += 1) {
          smoothed[i] = (capProfile[i - 1] + capProfile[i] * 2 + capProfile[i + 1]) / 4;
        }
        capProfile = smoothed;
      };

      const ensureFrostCache = (dark, intensity) => {
        const key = width + 'x' + height + '@' + dpr + ':' + (dark ? 'd' : 'l') + ':' + intensity.toFixed(2);
        if (key === frostCacheKey) return frostCache;
        frostCacheKey = key;
        frostCache = buildFrostTexture(width, height, dpr, dark, intensity);
        return frostCache;
      };

      const syncFlakeCounts = () => {
        const cfg = DENSITY_CONFIG[store.get().density] || DENSITY_CONFIG.medium;
        const widthFactor = width > 0 ? Math.min(1.25, Math.max(0.55, width / 640)) : 1;
        const topTarget = Math.max(8, Math.round(cfg.count * 0.65 * widthFactor));
        const innerTarget = Math.max(6, Math.round(cfg.count * 0.55 * widthFactor));
        while (topFlakes.length < topTarget) topFlakes.push(createTopFlake(width, false));
        if (topFlakes.length > topTarget) topFlakes.length = topTarget;
        while (innerFlakes.length < innerTarget) innerFlakes.push(createInnerFlake(width, height, false));
        if (innerFlakes.length > innerTarget) innerFlakes.length = innerTarget;
      };

      const syncSize = () => {
        const rect = card.getBoundingClientRect();
        const nextW = Math.max(0, Math.round(rect.width));
        const nextH = Math.max(0, Math.round(rect.height));
        const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
        const nextR = getCardCornerRadius(card, nextH);
        if (nextW === width && nextH === height && nextDpr === dpr && nextR === radius) return;
        width = nextW;
        height = nextH;
        dpr = nextDpr;
        radius = nextR;

        innerCanvas.width = Math.max(1, Math.round(width * dpr));
        innerCanvas.height = Math.max(1, Math.round(height * dpr));
        innerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        capCanvas.width = Math.max(1, Math.round(width * dpr));
        capCanvas.height = Math.max(1, Math.round(CAP_HEIGHT * dpr));
        capCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        frostCacheKey = '';
        rebuildCapProfile();
        syncFlakeCounts();
      };

      const drawTopSnowCap = (dark, maxDepth) => {
        if (width <= 24 || capProfile.length < 2) return;
        const inset = Math.max(10, radius * 0.62);
        const span = Math.max(1, width - inset * 2);
        const baseLine = CAP_TOP_PAD + 1;

        capCtx.beginPath();
        capCtx.moveTo(inset, baseLine + 1);
        for (let i = 0; i < capProfile.length; i += 1) {
          const u = i / (capProfile.length - 1);
          const x = inset + u * span;
          // Taper gently into the rounded corners at both ends
          const edgeFade = Math.min(1, Math.min(u, 1 - u) * 14);
          const h = (1.6 + capProfile[i] * maxDepth) * edgeFade;
          capCtx.lineTo(x, baseLine - h);
        }
        capCtx.lineTo(width - inset, baseLine + 1);
        capCtx.closePath();

        const grad = capCtx.createLinearGradient(0, baseLine - maxDepth - 2, 0, baseLine + 2);
        if (dark) {
          grad.addColorStop(0, 'rgba(222, 236, 255, 0.92)');
          grad.addColorStop(0.65, 'rgba(196, 218, 246, 0.85)');
          grad.addColorStop(1, 'rgba(168, 198, 234, 0.45)');
        } else {
          grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          grad.addColorStop(0.6, 'rgba(222, 236, 252, 0.90)');
          grad.addColorStop(1, 'rgba(176, 206, 240, 0.50)');
        }
        capCtx.fillStyle = grad;
        capCtx.fill();
      };

      const renderFrame = (dt, advance) => {
        const settings = store.get();
        if (!settings.enabled || width <= 0 || height <= 0) {
          innerCtx.clearRect(0, 0, width, height);
          capCtx.clearRect(0, 0, width, CAP_HEIGHT);
          return;
        }
        const cfg = DENSITY_CONFIG[settings.density] || DENSITY_CONFIG.medium;
        const dark = isDarkTheme();

        if (advance) {
          time += dt;
          pointer.vx *= Math.pow(0.08, dt);
        }

        // 1. Inner frost texture + faint drifting flakes
        innerCtx.clearRect(0, 0, width, height);
        const frost = ensureFrostCache(dark, settings.frost);
        if (frost !== null) {
          innerCtx.drawImage(frost, 0, 0, width, height);
        }

        const windBase = Math.sin(time * 0.28) * 5;
        for (let i = 0; i < innerFlakes.length; i += 1) {
          const f = innerFlakes[i];
          if (advance) {
            const sway = Math.sin(time * f.swayFreq + f.phase) * f.swayAmp;
            let breezePush = 0;
            if (settings.breeze && pointer.active) {
              const dx = f.x - pointer.x;
              const dy = f.y - pointer.y;
              const distSq = dx * dx + dy * dy;
              if (distSq < 100 * 100) {
                const influence = 1 - Math.sqrt(distSq) / 100;
                breezePush = pointer.vx * influence * 0.8 + (dx >= 0 ? 1 : -1) * influence * 12;
              }
            }
            f.x += (windBase + breezePush + sway * 0.2) * dt;
            f.y += f.speed * cfg.speedScale * dt;
            if (f.x < -6) f.x = width + 6;
            if (f.x > width + 6) f.x = -6;
            if (f.y > height + 4) {
              innerFlakes[i] = createInnerFlake(width, height, true);
              continue;
            }
          }
          const a = f.alpha * (dark ? 0.72 : 0.60);
          innerCtx.fillStyle = dark
            ? 'rgba(232, 244, 255, ' + a.toFixed(3) + ')'
            : 'rgba(130, 178, 228, ' + a.toFixed(3) + ')';
          innerCtx.beginPath();
          innerCtx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          innerCtx.fill();
        }

        // 2. Outer falling specks + top snow cap resting on the card border
        capCtx.clearRect(0, 0, width, CAP_HEIGHT);
        for (let i = 0; i < topFlakes.length; i += 1) {
          const f = topFlakes[i];
          if (advance) {
            const sway = Math.sin(time * f.swayFreq + f.phase) * f.swayAmp;
            f.x += (windBase * 0.6 + sway * 0.24) * dt;
            f.y += f.speed * cfg.speedScale * dt;
            if (f.x < 4) f.x = width - 4;
            if (f.x > width - 4) f.x = 4;
            if (f.y > CAP_TOP_PAD) {
              topFlakes[i] = createTopFlake(width, true);
              continue;
            }
          }
          capCtx.fillStyle = dark
            ? 'rgba(240, 248, 255, ' + f.alpha.toFixed(3) + ')'
            : 'rgba(132, 178, 228, ' + (f.alpha * 0.85).toFixed(3) + ')';
          capCtx.beginPath();
          capCtx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          capCtx.fill();
        }

        if (settings.accumulation) {
          drawTopSnowCap(dark, cfg.driftCap);
        }
      };

      const stopLoop = () => {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastTs = 0;
      };

      const shouldAnimate = () => {
        return !disposed
          && store.get().enabled
          && !prefersReducedMotion()
          && (typeof document === 'undefined' || !document.hidden);
      };

      const tick = (ts) => {
        rafId = 0;
        if (!shouldAnimate()) return;
        const dt = lastTs === 0 ? 0.016 : Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        renderFrame(dt, true);
        rafId = requestAnimationFrame(tick);
      };

      const syncState = () => {
        const settings = store.get();
        applyCardGlassVars(card, settings);
        innerCanvas.classList.toggle('dsh-snow-canvas-hidden', !settings.enabled);
        capCanvas.classList.toggle('dsh-snow-canvas-hidden', !settings.enabled);
        syncSize();
        syncFlakeCounts();
        if (!settings.enabled) {
          stopLoop();
          innerCtx.clearRect(0, 0, width, height);
          capCtx.clearRect(0, 0, width, CAP_HEIGHT);
          return;
        }
        renderFrame(0.016, false);
        if (shouldAnimate() && rafId === 0) {
          rafId = requestAnimationFrame(tick);
        } else if (!shouldAnimate()) {
          stopLoop();
        }
      };

      const onPointerMove = (event) => {
        if (!store.get().breeze) return;
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        if (pointer.active) {
          pointer.vx = Math.max(-90, Math.min(90, (x - pointer.lastX) * 2.2));
        }
        pointer.lastX = x;
        pointer.x = x;
        pointer.y = y;
        pointer.active = true;
      };

      const onPointerLeave = () => {
        pointer.active = false;
        pointer.vx = 0;
      };

      const onVisibility = () => syncState();

      const resizeObserver = typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => {
            syncSize();
            if (store.get().enabled && !shouldAnimate()) {
              renderFrame(0.016, false);
            }
          })
        : null;
      if (resizeObserver !== null) {
        resizeObserver.observe(card);
      }

      const themeObserver = typeof MutationObserver === 'function' && document.body !== null
        ? new MutationObserver(() => {
            frostCacheKey = '';
            if (store.get().enabled) renderFrame(0.016, false);
          })
        : null;
      if (themeObserver !== null) {
        themeObserver.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme'] });
      }

      const unsubscribe = store.subscribe(syncState);
      card.addEventListener('pointermove', onPointerMove, { passive: true });
      card.addEventListener('pointerleave', onPointerLeave, { passive: true });
      document.addEventListener('visibilitychange', onVisibility);

      let motionQuery = null;
      const onMotionChange = () => syncState();
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (typeof motionQuery.addEventListener === 'function') {
          motionQuery.addEventListener('change', onMotionChange);
        }
      }

      syncState();

      return () => {
        disposed = true;
        stopLoop();
        unsubscribe();
        applyCardGlassVars(card, { enabled: false });
        if (resizeObserver !== null) resizeObserver.disconnect();
        if (themeObserver !== null) themeObserver.disconnect();
        card.removeEventListener('pointermove', onPointerMove);
        card.removeEventListener('pointerleave', onPointerLeave);
        document.removeEventListener('visibilitychange', onVisibility);
        if (motionQuery !== null && typeof motionQuery.removeEventListener === 'function') {
          motionQuery.removeEventListener('change', onMotionChange);
        }
        innerCanvas.remove();
        capCanvas.remove();
      };
    }

    function installSnowManager(ctx, store) {
      ctx.effect(() => {
        if (typeof document === 'undefined') return undefined;
        const mounted = new Map();

        const sync = () => {
          const cards = document.querySelectorAll('[data-composer-card]');
          const alive = new Set();
          for (let i = 0; i < cards.length; i += 1) {
            const card = cards[i];
            alive.add(card);
            if (!mounted.has(card)) {
              mounted.set(card, attachCard(card, store));
            }
          }
          for (const [card, cleanup] of [...mounted.entries()]) {
            if (!alive.has(card)) {
              cleanup();
              mounted.delete(card);
            }
          }
        };

        const observer = typeof MutationObserver === 'function'
          ? new MutationObserver(sync)
          : null;
        if (observer !== null && document.body !== null) {
          observer.observe(document.body, { childList: true, subtree: true });
        }

        sync();

        return () => {
          if (observer !== null) observer.disconnect();
          for (const cleanup of mounted.values()) {
            cleanup();
          }
          mounted.clear();
        };
      }, 'composer-snow: card overlays');
    }

    function installStyles(ctx) {
      ctx.effect(() => {
        if (typeof document === 'undefined') return undefined;
        const style = document.createElement('style');
        style.setAttribute('data-plugin', '@local/composer-snow');
        style.textContent = CSS;
        document.head.append(style);
        return () => { style.remove(); };
      }, 'composer-snow: stylesheet');
    }

    function SnowflakeIcon() {
      return React.createElement('svg', {
        viewBox: '0 0 16 16',
        width: 15,
        height: 15,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
        React.createElement('line', { x1: 8, y1: 1.8, x2: 8, y2: 14.2 }),
        React.createElement('line', { x1: 2.6, y1: 4.9, x2: 13.4, y2: 11.1 }),
        React.createElement('line', { x1: 13.4, y1: 4.9, x2: 2.6, y2: 11.1 }),
        React.createElement('path', { d: 'M6.3 3.4L8 4.8L9.7 3.4' }),
        React.createElement('path', { d: 'M6.3 12.6L8 11.2L9.7 12.6' }),
      );
    }

    function createControl(store, t) {
      return function ComposerSnowControl() {
        const [settings, setSettings] = React.useState(() => store.get());
        const [open, setOpen] = React.useState(false);
        const [position, setPosition] = React.useState(null);
        const triggerRef = React.useRef(null);
        const panelRef = React.useRef(null);

        React.useEffect(() => store.subscribe(setSettings), []);

        const computePosition = React.useCallback(() => {
          if (triggerRef.current === null) return null;
          const rect = triggerRef.current.getBoundingClientRect();
          const vw = window.innerWidth || 1024;
          const left = Math.max(8, Math.min(vw - PANEL_WIDTH - 8, rect.right - PANEL_WIDTH));
          const bottom = Math.max(8, window.innerHeight - rect.top + 8);
          return { left, bottom, width: PANEL_WIDTH };
        }, []);

        React.useEffect(() => {
          if (!open) return undefined;
          setPosition(computePosition());
          const onResize = () => setPosition(computePosition());
          const onPointerDown = (event) => {
            const target = event.target;
            if (panelRef.current !== null && panelRef.current.contains(target)) return;
            if (triggerRef.current !== null && triggerRef.current.contains(target)) return;
            setOpen(false);
          };
          const onKeyDown = (event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              setOpen(false);
              if (triggerRef.current !== null) triggerRef.current.focus();
            }
          };
          window.addEventListener('resize', onResize);
          window.addEventListener('scroll', onResize, true);
          document.addEventListener('pointerdown', onPointerDown, true);
          document.addEventListener('keydown', onKeyDown, true);
          return () => {
            window.removeEventListener('resize', onResize);
            window.removeEventListener('scroll', onResize, true);
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('keydown', onKeyDown, true);
          };
        }, [open, computePosition]);

        const reduced = prefersReducedMotion();

        const trigger = React.createElement('button', {
          ref: triggerRef,
          type: 'button',
          className: settings.enabled ? 'dsh-snow-trigger dsh-snow-trigger-on' : 'dsh-snow-trigger',
          'aria-label': t('trigger.aria'),
          'aria-expanded': open,
          'aria-haspopup': 'dialog',
          title: t('trigger.title'),
          onMouseDown: (event) => { event.preventDefault(); },
          onClick: () => { setOpen((prev) => !prev); },
        }, React.createElement(SnowflakeIcon));

        const panel = open && position !== null ? createPortal(React.createElement('div', {
          ref: panelRef,
          className: 'dsh-snow-popover',
          role: 'dialog',
          'aria-label': t('panel.title'),
          style: { left: position.left + 'px', bottom: position.bottom + 'px', width: position.width + 'px' },
        },
          React.createElement('div', { className: 'dsh-snow-head' },
            React.createElement('span', { className: 'dsh-snow-title' }, t('panel.title')),
            React.createElement('button', {
              type: 'button',
              className: settings.enabled ? 'dsh-snow-pill dsh-snow-pill-on' : 'dsh-snow-pill',
              onClick: () => { store.update({ enabled: !settings.enabled }); },
            }, settings.enabled ? t('toggle.on') : t('toggle.off')),
          ),
          React.createElement('div', { className: 'dsh-snow-section' },
            React.createElement('span', { className: 'dsh-snow-label' }, t('field.density')),
            React.createElement('div', { className: 'dsh-snow-seg' },
              ['light', 'medium', 'heavy'].map((key) => React.createElement('button', {
                key,
                type: 'button',
                className: settings.density === key
                  ? 'dsh-snow-seg-btn dsh-snow-seg-btn-on'
                  : 'dsh-snow-seg-btn',
                onClick: () => { store.update({ density: key, enabled: true }); },
              }, t('density.' + key))),
            ),
          ),
          React.createElement('div', { className: 'dsh-snow-section' },
            React.createElement('div', { className: 'dsh-snow-label-row' },
              React.createElement('span', { className: 'dsh-snow-label' }, t('field.opacity')),
              React.createElement('span', { className: 'dsh-snow-val' }, Math.round(settings.opacity * 100) + '%'),
            ),
            React.createElement('input', {
              type: 'range',
              className: 'dsh-snow-range',
              min: 0,
              max: 1,
              step: 0.02,
              value: settings.opacity,
              onChange: (event) => { store.update({ opacity: Number(event.target.value), enabled: true }); },
            }),
          ),
          React.createElement('div', { className: 'dsh-snow-section' },
            React.createElement('div', { className: 'dsh-snow-label-row' },
              React.createElement('span', { className: 'dsh-snow-label' }, t('field.frost')),
              React.createElement('span', { className: 'dsh-snow-val' }, Math.round(settings.frost * 100) + '%'),
            ),
            React.createElement('input', {
              type: 'range',
              className: 'dsh-snow-range',
              min: 0,
              max: 1,
              step: 0.02,
              value: settings.frost,
              onChange: (event) => { store.update({ frost: Number(event.target.value), enabled: true }); },
            }),
          ),
          React.createElement('label', { className: 'dsh-snow-row' },
            React.createElement('span', null, t('field.accumulation')),
            React.createElement('input', {
              type: 'checkbox',
              checked: settings.accumulation,
              onChange: (event) => { store.update({ accumulation: event.target.checked }); },
            }),
          ),
          React.createElement('label', { className: 'dsh-snow-row' },
            React.createElement('span', null, t('field.breeze')),
            React.createElement('input', {
              type: 'checkbox',
              checked: settings.breeze,
              onChange: (event) => { store.update({ breeze: event.target.checked }); },
            }),
          ),
          reduced ? React.createElement('p', { className: 'dsh-snow-note' }, t('note.reducedMotion')) : null,
        ), document.body) : null;

        return React.createElement(React.Fragment, null, trigger, panel);
      };
    }

    const inject = ['slots', 'locale'];

    function apply(ctx) {
      const store = createStore();
      const t = ctx.locale.bind(NS);
      installStyles(ctx);
      ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'composer-snow: dictionaries');
      ctx.effect(() => () => store.dispose(), 'composer-snow: store');
      installSnowManager(ctx, store);
      const Control = createControl(store, t);
      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
        name: 'conversation.input.right',
        id: 'composer-snow',
        order: 10,
      }, Control));
    }

    return { inject, apply };
  },
});
