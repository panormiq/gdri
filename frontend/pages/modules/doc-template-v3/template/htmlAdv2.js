/**
 * Charge le moteur de guides du canvas A4 (Adv2Snap + CSS).
 */

export function loadAdv2Guides() {
  const base = (typeof window !== 'undefined' && window.BASE_URL) ? window.BASE_URL : '/';
  if (!document.getElementById('adv2-canvas-css')) {
    const link = document.createElement('link');
    link.id = 'adv2-canvas-css';
    link.rel = 'stylesheet';
    link.href = base + 'pages/modules/document-agent-v2/assets/css/canvas-editor.css';
    document.head.appendChild(link);
  }
  if (window.Adv2Snap) return Promise.resolve(window.Adv2Snap);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = base + 'pages/modules/document-agent-v2/assets/js/snap-guides.js';
    script.onload = () => resolve(window.Adv2Snap || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });
}

export function snapPageOf(width, height, enabled) {
  return {
    widthMm: width || 1,
    heightMm: height || 1,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    snap: {
      enabled: enabled !== false,
      thresholdMm: 8,
      snapToPage: true,
      snapToGuides: true,
      snapToNodes: true
    }
  };
}
