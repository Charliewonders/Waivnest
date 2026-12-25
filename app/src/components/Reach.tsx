'use client';

import { useId, useMemo, useState } from 'react';
import { reach } from '@/lib/fund';
import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';

/** Same small random generator every time, so the picture does not change while you look at it. */
function dice(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

/** Lets a donor see why the fund can stand behind more fees than it holds, using the fund's own sums. */
export function Reach({ typicalSen, chance, basis }: { typicalSen: number; chance: number; basis: string }) {
  const [amount, setAmount] = useState(5000);
  const id = useId();
  const cash = amount * 100;
  const now = useMemo(() => reach(cash, typicalSen, chance), [cash, typicalSen, chance]);
  const months = useMemo(() => {
    const roll = dice(42);
    return Array.from({ length: 100 }, () => {
      const lift = RULES.stress * (roll() < RULES.busyShare ? RULES.busyLift : 1);
      let paid = 0;
      for (let i = 0; i < now.pets; i++) if (roll() < Math.min(1, chance * lift)) paid += typicalSen;
      return paid;
    });
  }, [now.pets, typicalSen, chance]);
  const enough = months.filter((m) => m <= cash).length;
  const top = Math.max(cash * 1.12, ...months);
  return (
    <div className="reach">
      <div>
        <label htmlFor={id} className="strong">If the fund holds {rm(cash)}</label>
        <input id={id} className="range" type="range" min={500} max={20000} step={500} value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <output htmlFor={id} className="big">it can cover {now.pets} {now.pets === 1 ? 'pet' : 'pets'}, {rm(now.promisedSen)} in fees.</output>
      </div>
      <figure>
        <svg className="curve" viewBox="0 0 600 162" role="img" aria-label={`In 100 simulated months, the money held was enough in ${enough}.`}>
          {months.map((m, i) => <rect key={i} x={i * 6} width={4} y={160 - (m / top) * 150} height={(m / top) * 150} rx={1} fill={m <= cash ? 'var(--action)' : 'var(--error)'} />)}
          <line x1={0} x2={600} y1={160 - (cash / top) * 150} y2={160 - (cash / top) * 150} stroke="var(--ink)" strokeWidth={2} />
        </svg>
        <figcaption className="small muted" style={{ marginTop: 12 }}>Each bar is the fees paid in one of 100 simulated months. The line is the money held, and it was enough in {enough} of them. Based on a typical fee of {rm(typicalSen)} and a {Math.round(chance * 100)}% chance of adoption in 30 days once the fee is covered, with the fund’s safety margins added. {basis}</figcaption>
      </figure>
    </div>
  );
}
