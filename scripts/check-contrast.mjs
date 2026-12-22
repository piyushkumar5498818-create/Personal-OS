#!/usr/bin/env node
/**
 * Verifies WCAG 2.2 AA contrast ratios for Evening and Paper palettes.
 * Run: node scripts/check-contrast.mjs
 */

function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(hexA, hexB) {
  const l1 = luminance(hexA);
  const l2 = luminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const palettes = {
  evening: {
    bgCanvas: '#1B1815',
    bgSurface: '#24201C',
    bgRaised: '#2D2823',
    text: '#F2EFE9',
    textMuted: '#ABA399',
    accent: '#7F986B',
    accentStrong: '#566947',
    onAccent: '#F6F2E9',
    danger: '#E07A5F',
    warning: '#E0B45C',
    success: '#8AA376',
    focus: '#9AB585',
  },
  paper: {
    bgCanvas: '#F6F2E9',
    bgSurface: '#EFEAE0',
    bgRaised: '#FFFFFF',
    text: '#1B1815',
    textMuted: '#5F584F',
    accent: '#4E6140',
    accentStrong: '#465839',
    onAccent: '#F6F2E9',
    danger: '#B84227',
    warning: '#94620E',
    success: '#4E6140',
    focus: '#465839',
  },
};

let failures = 0;

for (const [name, p] of Object.entries(palettes)) {
  const checks = [
    ['text on bgCanvas', p.text, p.bgCanvas, 4.5],
    ['text on bgSurface', p.text, p.bgSurface, 4.5],
    ['text on bgRaised', p.text, p.bgRaised, 4.5],
    ['textMuted on bgCanvas', p.textMuted, p.bgCanvas, 4.5],
    ['textMuted on bgSurface', p.textMuted, p.bgSurface, 4.5],
    ['textMuted on bgRaised', p.textMuted, p.bgRaised, 4.5],
    ['onAccent on accentStrong', p.onAccent, p.accentStrong, 4.5],
    ['accent on bgCanvas', p.accent, p.bgCanvas, 3.0],
    ['danger on bgCanvas', p.danger, p.bgCanvas, 4.5],
    ['warning on bgCanvas', p.warning, p.bgCanvas, 4.5],
    ['success on bgCanvas', p.success, p.bgCanvas, 4.5],
    ['focus on bgCanvas', p.focus, p.bgCanvas, 3.0],
  ];

  for (const [label, fg, bg, min] of checks) {
    const ratio = contrastRatio(fg, bg);
    const ok = ratio >= min;
    if (!ok) failures += 1;
    console.log(
      `${ok ? 'PASS' : 'FAIL'} [${name}] ${label}: ${ratio.toFixed(2)}:1 (min ${min}:1)`
    );
  }
}

if (failures > 0) {
  console.error(`\n${failures} contrast check(s) failed.`);
  process.exit(1);
}
console.log('\nAll WCAG 2.2 AA contrast checks passed.');
