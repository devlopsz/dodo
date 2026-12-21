import { useEffect, useRef, useState } from 'react';
import './DiceRoller.css';

const UI_FILES = import.meta.glob('/ui/*.png', { eager: true, query: '?url', import: 'default' });
const scribble = Object.entries(UI_FILES).find(([path]) => path.toLowerCase().includes('rabisco-de-sele'))?.[1];
const ART = import.meta.glob('/assets/dado/face-*.{png,jpg,jpeg,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
});
const faces = Array.from({ length: 10 }, (_, index) => {
  const number = String(index + 1).padStart(2, '0');
  const path = Object.keys(ART).find((item) => item.toLowerCase().endsWith(`/face-${number}.png`))
    ?? Object.keys(ART).find((item) => item.toLowerCase().includes(`/face-${number}.`));
  return path ? ART[path] : null;
});
const imageCache = faces.map((src) => {
  if (!src) return null;
  const image = new Image();
  image.src = src;
  return image;
});

const vertices = [
  [0, 0, 1.22],
  ...Array.from({ length: 5 }, (_, i) => {
    const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
    return [Math.cos(angle) * 0.92, Math.sin(angle) * 0.92, 0];
  }),
  [0, 0, -1.22],
];
const triangles = [
  ...Array.from({ length: 5 }, (_, i) => [0, 1 + i, 1 + ((i + 1) % 5)]),
  ...Array.from({ length: 5 }, (_, i) => [6, 1 + ((i + 1) % 5), 1 + i]),
];

const normalize = (v) => {
  const length = Math.hypot(...v) || 1;
  return v.map((n) => n / length);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => a.map((n, i) => n - b[i]);
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);
const quatAxis = (axis, angle) => {
  const a = normalize(axis), half = angle / 2, sin = Math.sin(half);
  return [Math.cos(half), a[0] * sin, a[1] * sin, a[2] * sin];
};
const quatMul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
const rotate = (q, v) => {
  const p = [0, ...v], conjugate = [q[0], -q[1], -q[2], -q[3]];
  return quatMul(quatMul(q, p), conjugate).slice(1);
};
const slerp = (from, to, t) => {
  let target = to, cosine = dot(from, to);
  if (cosine < 0) { target = to.map((n) => -n); cosine = -cosine; }
  if (cosine > 0.9995) return normalize(from.map((n, i) => n + (target[i] - n) * t));
  const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
  const sin = Math.sin(angle);
  return from.map((n, i) => (Math.sin((1 - t) * angle) * n + Math.sin(t * angle) * target[i]) / sin);
};

export default function DiceRoller({ onBack }) {
  const canvasRef = useRef(null);
  const orientation = useRef([1, 0, 0, 0]);
  const animation = useRef(null);
  const [rolling, setRolling] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let frame;
    let width = 1, height = 1, dpr = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width; height = rect.height;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    };
    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width, height) * 0.36;
      const points = vertices.map((point) => {
        const [x, y, z] = rotate(orientation.current, point);
        const perspective = 3.7 / (3.7 - z * 0.36);
        return { x: width / 2 + x * scale * perspective, y: height / 2 - y * scale * perspective, z };
      });
      const ordered = triangles.map((indices, index) => ({
        indices, index,
        depth: indices.reduce((sum, vertex) => sum + points[vertex].z, 0) / 3,
      })).sort((a, b) => a.depth - b.depth);
      for (const { indices, index, depth } of ordered) {
        const [a, b, c] = indices.map((vertex) => points[vertex]);
        const image = imageCache[index];
        ctx.save();
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.clip();
        const shade = Math.round(229 + Math.max(0, depth) * 18);
        ctx.fillStyle = `rgb(${shade} ${shade} ${shade})`;
        ctx.fillRect(0, 0, width, height);
        if (image?.complete && image.naturalWidth) {
          const edgeBC = Math.hypot(b.x - c.x, b.y - c.y);
          const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;
          const faceHeight = (2 * area) / edgeBC;
          const dirX = (c.x - b.x) / edgeBC, dirY = (c.y - b.y) / edgeBC;
          let inX = -dirY, inY = dirX;
          const baseX = (b.x + c.x) / 2, baseY = (b.y + c.y) / 2;
          if ((a.x - baseX) * inX + (a.y - baseY) * inY < 0) { inX *= -1; inY *= -1; }
          const inset = faceHeight * 0.035;
          const margin = 0.9;
          const aspect = image.naturalWidth / image.naturalHeight;
          const imageHeight = margin * edgeBC * (1 - inset / faceHeight) / (aspect + margin * edgeBC / faceHeight);
          const imageWidth = imageHeight * aspect;
          ctx.globalAlpha = 1;
          ctx.save();
          ctx.translate(baseX + inX * inset, baseY + inY * inset);
          ctx.transform(dirX, dirY, inX, inY, 0, 0);
          ctx.drawImage(image, -imageWidth / 2, 0, imageWidth, imageHeight);
          ctx.restore();
        }
        ctx.restore();
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y);
        ctx.closePath(); ctx.lineWidth = 1.35; ctx.strokeStyle = 'rgba(70,70,70,.8)'; ctx.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);

  const roll = () => {
    if (rolling) return;
    const face = Math.floor(Math.random() * 10);
    const [ia, ib, ic] = triangles[face].map((i) => vertices[i]);
    const normal = normalize(cross(sub(ib, ia), sub(ic, ia)));
    const axis = cross(normal, [0, 0, 1]);
    const align = Math.hypot(...axis) < 1e-5 ? [1, 0, 0, 0] : quatAxis(axis, Math.acos(Math.max(-1, Math.min(1, dot(normal, [0, 0, 1])))));
    const end = quatMul(quatAxis([0, 0, 1], Math.random() * Math.PI * 2), align);
    const start = orientation.current;
    const extraTurns = 4 + Math.floor(Math.random() * 3);
    setRolling(true);
    const started = performance.now(), duration = 1850;
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 4;
      const current = slerp(start, end, eased);
      const spin = quatAxis([0, 0, 1], (1 - eased) * extraTurns * Math.PI * 2);
      orientation.current = quatMul(spin, current);
      if (progress < 1) animation.current = requestAnimationFrame(tick);
      else {
        orientation.current = end;
        setRolling(false);
      }
    };
    animation.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  return <main className="screen dice-screen">
    <button className="back dice-back" aria-label="Voltar ao menu" onClick={onBack}>×</button>
    <div className="dice-stage" aria-label="Dado de dez faces">
      <canvas ref={canvasRef} role="img" aria-label="Dado de dez faces" />
    </div>
    <div className="dice-controls">
      <button className="dice-roll" disabled={rolling} onClick={roll}>
        <img src={scribble} alt="" />
        <span>{rolling ? 'rolando...' : 'rolar'}</span>
      </button>
    </div>
  </main>;
}
