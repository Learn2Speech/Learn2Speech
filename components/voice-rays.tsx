// Short lines around a round thing, like sound coming off it: the recording dial (they swell with your voice, see
// VolumeBars' onLevel) and the upload circle. Decoration only.
import { cn } from "@/lib/utils";

const LENGTHS = [3, 6, 4, 8, 5, 9, 6, 4]; // repeated around the circle
const COUNT = 56;
const round = (n: number) => n.toFixed(2); // so the server and the browser write the same number

export default function VoiceRays({ ref, className }: { ref?: React.Ref<SVGSVGElement>; className?: string }) {
  return (
    <svg ref={ref} viewBox="0 0 140 140" aria-hidden="true" className={cn("pointer-events-none absolute inset-[-20%] size-[140%] stroke-teal-mark/50", className)} strokeWidth={1.6} strokeLinecap="round">
      {Array.from({ length: COUNT }, (_, i) => {
        const a = (i / COUNT) * Math.PI * 2, from = 55, to = from + LENGTHS[i % LENGTHS.length];
        return <line key={i} x1={round(70 + from * Math.cos(a))} y1={round(70 + from * Math.sin(a))} x2={round(70 + to * Math.cos(a))} y2={round(70 + to * Math.sin(a))} />;
      })}
    </svg>
  );
}
