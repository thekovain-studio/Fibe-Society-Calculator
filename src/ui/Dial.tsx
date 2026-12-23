import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";

const SIZE = 264;
const C = SIZE / 2;

const point = (angle: number, radius: number): [number, number] => [
  C + radius * Math.sin(angle),
  C - radius * Math.cos(angle),
];

/**
 * A watch-like dial for the day of the month. Only the red handle can be
 * dragged, so scrolling past the dial never changes the date by accident.
 */
export const Dial = ({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) => {
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [year, month, day] = value.split("-").map(Number);
  const days = new Date(year, month, 0).getDate();
  const angleOf = (d: number) => ((d - 1) / days) * Math.PI * 2;

  const setDay = (d: number) => {
    const next = Math.min(days, Math.max(1, d));
    if (next !== day) onChange(`${value.slice(0, 8)}${String(next).padStart(2, "0")}`);
  };

  const drag = (e: PointerEvent) => {
    if (!dragging.current || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2;
    const y = e.clientY - r.top - r.height / 2;
    const turn = (Math.atan2(x, -y) / (Math.PI * 2) + 1) % 1;
    const next = (Math.round(turn * days) % days) + 1;
    // Stop at the ends of the month instead of jumping from the last day to the first.
    if (Math.abs(next - day) > days / 2) return;
    setDay(next);
  };

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setDay(day + step);
  };

  const angle = angleOf(day);
  const [hx, hy] = point(angle, 116);
  const [nx, ny] = point(angle, 82);
  const monthName = monthYear(monthIndex(value));

  return (
    <div className="dial" ref={box}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const major = d === 1 || (d % 5 === 0 && d < 30);
          const a = angleOf(d);
          const [x1, y1] = point(a, 122);
          const [x2, y2] = point(a, major ? 108 : 114);
          const [tx, ty] = point(a, 94);
          return (
            <g key={d}>
              <line className={major ? "tick-major" : "tick-minor"} x1={x1} y1={y1} x2={x2} y2={y2} />
              {major && d !== day && (
                <text x={tx} y={ty + 6.5} textAnchor="middle">
                  {d}
                </text>
              )}
            </g>
          );
        })}
        <line className="needle" x1={nx} y1={ny} x2={hx} y2={hy} />
      </svg>
      <div className="dial-face">
        <span className="dial-day">{day}</span>
        <span>{monthName}</span>
      </div>
      <div
        className="dial-handle"
        role="slider"
        tabIndex={0}
        aria-label={t("Closing day")}
        aria-valuemin={1}
        aria-valuemax={days}
        aria-valuenow={day}
        aria-valuetext={`${day} ${monthName}`}
        style={{ left: `${(hx / SIZE) * 100}%`, top: `${(hy / SIZE) * 100}%` }}
        onKeyDown={onKey}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={drag}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      />
    </div>
  );
};
