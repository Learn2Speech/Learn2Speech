// The still picture of the sea: what everyone sees first, and what stays when the browser can't do 3D or the visitor
// asked for less motion. Plain SVG and CSS (sea.css), in the same places as the 3D scene so the change is quiet.
const BARS = [[132, 46], [166, 88], [200, 134], [234, 164], [268, 118], [302, 72], [336, 42]];

function Monument() {
  return (
    <>
      {[[-62, -58, 564, 420], [-30, -28, 500, 360]].map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} rx="130" fill="none" stroke="var(--sea-stone)" strokeWidth="7" opacity={0.28 + i * 0.22} />
      ))}
      <rect x="14" y="14" width="412" height="276" rx="92" fill="none" stroke="var(--sea-stone)" strokeWidth="28" />
      <path d="M150 302 L150 352 L206 302 Z" fill="var(--sea-stone)" />
      {BARS.map(([x, h], i) => (
        <rect key={x} x={x - 30} y={270 - h} width="23" height={h} rx="11.5" fill={i === 4 ? "var(--sea-ember)" : "var(--sea-bar)"} />
      ))}
    </>
  );
}

export default function Still() {
  return (
    <div className="sea-still">
      <div className="sea-still-world">
        <svg viewBox="-70 -70 580 420" className="sea-still-up"><Monument /></svg>
        <svg viewBox="-70 -70 580 420" className="sea-still-down"><Monument /></svg>
      </div>
    </div>
  );
}
