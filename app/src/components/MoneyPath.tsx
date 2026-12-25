import { rm } from '@/lib/money';
import { RULES } from '@/lib/rules';
import { Icon, type IconName } from './Icon';

/** Four stops of one gift. `at` lights the stops that have really happened. */
export function MoneyPath({ at = 0, steps, level: Title = 'h3' }: { at?: number; level?: 'h2' | 'h3'; steps?: readonly { icon: IconName; title: string; text: string }[] }) {
  const list = steps ?? [
    { icon: 'tag', title: 'You give', text: 'The gift goes to the fund and is written in the public ledger.' },
    { icon: 'clock', title: 'A cover opens', text: `The fund promises to pay a pet’s adoption fee if it is adopted in the next ${RULES.coverDays} days.` },
    { icon: 'home', title: 'The pet goes home', text: 'The adopter and the rescuer both confirm it. If nobody adopts, the cover ends and the money moves to another pet.' },
    { icon: 'ledger', title: 'The rescuer is paid', text: `The fund pays the fee, up to ${rm(RULES.maxCoverSen)}, and your receipt shows which pet it paid for.` },
  ] as const;
  return (
    <ol className="path-steps">
      {list.map((s, i) => (
        <li key={s.title} className={i < at ? 'on' : undefined}>
          <span className="stop"><Icon name={i < at ? 'check' : s.icon} /></span>
          <Title className="name">{s.title}</Title>
          <p className="muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}
