import { useEffect, useState } from 'react';
import { MAX_OPTIONS, parseOptions, type WheelState } from '@gamemela/shared';
import type { ScreenProps } from '../registry';

const COLORS = ['#c7d2fe', '#fde68a', '#bbf7d0', '#fbcfe8', '#bae6fd', '#fed7aa'];
const SIZE = 300;
const R = SIZE / 2;

function point(angleDeg: number, radius: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [R + radius * Math.cos(a), R + radius * Math.sin(a)] as const;
}

function Wheel({
  options,
  rotation,
  spinning,
}: {
  options: string[];
  rotation: number;
  spinning: boolean;
}) {
  const n = options.length;
  const step = 360 / n;
  return (
    <div className="relative mx-auto w-full max-w-xs">
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1 text-3xl leading-none text-slate-900"
      >
        ▼
      </div>
      <div className="overflow-hidden rounded-full">
        <svg
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label={`Wheel with ${n} options: ${options.join(', ')}`}
          className="w-full"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? 'transform 3s cubic-bezier(0.17, 0.67, 0.2, 1)' : 'none',
          }}
        >
          {options.map((label, i) => {
            const [x1, y1] = point(i * step, R - 2);
            const [x2, y2] = point((i + 1) * step, R - 2);
            const mid = i * step + step / 2;
            const [tx, ty] = point(mid, R * 0.62);
            const shown = label.length > 12 ? `${label.slice(0, 11)}…` : label;
            return (
              <g key={label}>
                <path
                  d={
                    n === 1
                      ? ''
                      : `M${R} ${R} L${x1} ${y1} A${R - 2} ${R - 2} 0 ${step > 180 ? 1 : 0} 1 ${x2} ${y2} Z`
                  }
                  fill={COLORS[i % COLORS.length]}
                  stroke="#334155"
                  strokeWidth="1.5"
                />
                <text
                  x={tx}
                  y={ty}
                  fontSize={n > 8 ? 11 : 13}
                  fontWeight="600"
                  fill="#0f172a"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${mid} ${tx} ${ty})`}
                >
                  {shown}
                </text>
              </g>
            );
          })}
          <circle cx={R} cy={R} r="10" fill="#334155" />
        </svg>
      </div>
    </div>
  );
}

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function WheelScreen({ state, dispatch, error }: ScreenProps) {
  const s = state as WheelState;
  const n = s.options.length;
  const [shownResult, setShownResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.options.join('\n'));

  const rotation =
    s.resultIndex === null ? 0 : s.spinCount * 360 * 5 - (s.resultIndex + 0.5) * (360 / n);

  useEffect(() => {
    if (s.resultIndex === null) return;
    const reduce = prefersReducedMotion();
    setSpinning(!reduce);
    setShownResult(reduce ? s.options[s.resultIndex]! : null);
    if (reduce) return;
    const id = setTimeout(() => {
      setSpinning(false);
      setShownResult(s.options[s.resultIndex!]!);
    }, 3100);
    return () => clearTimeout(id);
    // Only react to a new spin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.spinCount]);

  return (
    <div className="flex flex-col gap-4">
      <Wheel options={s.options} rotation={rotation} spinning={spinning} />

      <div
        aria-live="polite"
        className="min-h-14 rounded-2xl bg-white p-3 text-center text-2xl font-bold shadow-sm"
      >
        {shownResult ?? (spinning ? 'Spinning…' : 'Tap Spin!')}
      </div>

      <button
        type="button"
        className="btn btn-primary"
        disabled={spinning}
        onClick={() => dispatch({ type: 'spin' })}
      >
        {s.spinCount === 0 ? 'Spin' : 'Spin again'}
      </button>

      {!editing ? (
        <button
          type="button"
          className="btn btn-secondary"
          disabled={spinning}
          onClick={() => {
            setDraft(s.options.join('\n'));
            setEditing(true);
          }}
        >
          Edit options
        </button>
      ) : (
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            dispatch({ type: 'setOptions', options: parseOptions(draft) });
            setShownResult(null);
            setEditing(false);
          }}
        >
          <label className="flex flex-col gap-1 font-medium">
            Options (one per line, 2–{MAX_OPTIONS})
            <textarea
              className="field"
              rows={6}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary flex-1">
              Save
            </button>
            <button
              type="button"
              className="btn btn-secondary flex-1"
              onClick={() => setEditing(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {s.history.length > 0 && (
        <p className="text-sm text-slate-600">
          Recent: {[...s.history].reverse().slice(0, 5).join(' · ')}
        </p>
      )}
      {error && (
        <p role="alert" className="text-center text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
