import { useEffect, useState } from 'react';

// The Pathy mark (public/logo.png) as SVG: three slides seen at an angle. Overlaps multiply, as in the logo; the svg's
// `isolation` keeps that blending between the three shapes, so the mark looks the same on light and dark backgrounds.
const SLIDES = [
  { fill: '#6053be', d: 'M15 136.7L73 170.1A10 10 0 0 1 78 178.8L78 246.7A10 10 0 0 1 63 255.4L5 221.9A10 10 0 0 1 0 213.2L0 145.3A10 10 0 0 1 15 136.7Z' },
  { fill: '#4282c9', d: 'M56 68.7L153 124.7A10 10 0 0 1 158 133.3L158 246.7A10 10 0 0 1 143 255.4L46 199.4A10 10 0 0 1 41 190.7L41 77.3A10 10 0 0 1 56 68.7Z' },
  { fill: '#23b1d3', d: 'M97 0.7L233 79.2A10 10 0 0 1 238 87.8L238 246.7A10 10 0 0 1 223 255.4L87 176.9A10 10 0 0 1 82 168.2L82 9.3A10 10 0 0 1 97 0.7Z' },
];

/** The logo mark. `animated`: the three slides lift one after the other (with room above for the lift). */
export function PathyMark({ size = 48, animated = false }: { size?: number; animated?: boolean }) {
  const [top, height] = animated ? [-26, 284] : [-1, 258];
  return (
    <svg className={`pathy-mark${animated ? ' animated' : ''}`} width={size} height={Math.round(size * height / 239)}
         viewBox={`0 ${top} 239 ${height}`} aria-hidden="true" focusable="false">
      {SLIDES.map(s => <path key={s.fill} fill={s.fill} d={s.d} />)}
    </svg>
  );
}

const SLIDE_SERVER_WAKING = 'The slide server is waking up. This can take a few seconds.';

/** Waiting on a server. They sleep when nobody uses them, so after a few seconds the loader says why it takes long. */
export default function Loader({ label, size = 64, className = '', slowLabel = SLIDE_SERVER_WAKING }: { label: string; size?: number; className?: string; slowLabel?: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 2500); return () => clearTimeout(t); }, []);
  return (
    <div className={`loader ${className}`} role="status">
      <PathyMark size={size} animated />
      <span className="loader-label">{label}</span>
      {slow && <span className="loader-slow">{slowLabel}</span>}
    </div>
  );
}
