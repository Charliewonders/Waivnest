import type { ReactNode } from 'react';

/**
 * Waivnest icons, drawn for this product on a 24 grid.
 * One family rule: a 1.75 outline, and where the picture has a heart to it,
 * one solid drop, taken from the drop inside the wordmark.
 */
const Drop = ({ x, y, s = 1, r = 0 }: { x: number; y: number; s?: number; r?: number }) => (
  <path
    d="M0-2.9C1.6-1 2.3.1 2.3 1.2a2.3 2.3 0 1 1-4.6 0C-2.3.1-1.6-1 0-2.9Z"
    transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}
    fill="currentColor"
    stroke="none"
  />
);

const art = {
  search: <><circle cx="10.5" cy="10.5" r="6.75" /><path d="m15.6 15.6 4.9 4.9" /><Drop x={10.5} y={10.6} s={0.85} /></>,
  menu: <path d="M3.5 7.5h17M3.5 12.5h12M3.5 17.5h17" />,
  close: <path d="m5.5 5.5 13 13m0-13-13 13" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7" /></>,
  moon: <><path d="M19.8 14.6A8.3 8.3 0 1 1 9.4 4.2a6.6 6.6 0 0 0 10.4 10.4Z" /><Drop x={17.6} y={6} s={0.7} /></>,
  paw: <><path d="M12 11.8c2.7 0 5.2 2.6 5.2 5.1 0 1.7-1.3 2.9-2.9 2.9-1 0-1.5-.5-2.3-.5s-1.3.5-2.3.5c-1.6 0-2.9-1.2-2.9-2.9 0-2.5 2.5-5.1 5.2-5.1Z" /><Drop x={4.7} y={11} s={0.72} r={-24} /><Drop x={9.2} y={6.3} s={0.8} r={-8} /><Drop x={14.8} y={6.3} s={0.8} r={8} /><Drop x={19.3} y={11} s={0.72} r={24} /></>,
  tag: <><circle cx="12" cy="14" r="7" /><path d="M12 7V5.2M10 3.6a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z" /><Drop x={12} y={14} /></>,
  home: <><path d="M3.5 11.2 12 4l8.5 7.2M5.8 9.5v9.7h12.4V9.5" /><Drop x={12} y={14.5} s={1.05} /></>,
  dog: <><path d="M7.3 5.2C5.5 4.6 3.3 6 3.3 9c0 2.3 1.1 3.9 2.3 3.9.5 0 .9-.2 1.2-.6M16.7 5.2c1.8-.6 4 .8 4 3.8 0 2.3-1.1 3.9-2.3 3.9-.5 0-.9-.2-1.2-.6" /><path d="M7.3 5.2C8.6 4.5 10.2 4.2 12 4.2s3.4.3 4.7 1c.5 1.6.7 3.5.7 5.6 0 5-2 8.8-5.4 8.8s-5.4-3.8-5.4-8.8c0-2.1.2-4 .7-5.6Z" /><Drop x={12} y={14.6} s={0.9} r={180} /><path d="M9.6 9.9v.1M14.4 9.9v.1" strokeWidth="2.3" /></>,
  cat: <><path d="M5 4.2v8.3c0 4.3 3.1 7.3 7 7.3s7-3 7-7.3V4.2l-4.1 3.1a10 10 0 0 0-5.8 0L5 4.2Z" /><Drop x={12} y={14} s={0.7} r={180} /><path d="M9.3 11.4v.1M14.7 11.4v.1" strokeWidth="2.3" /><path d="m2.8 14.3 3-.5M21.2 14.3l-3-.5" /></>,
  ledger: <><path d="M5.5 3.7h13v16.6l-2.2-1.5-2.1 1.5-2.2-1.5-2.2 1.5-2.1-1.5-2.2 1.5V3.7Z" /><path d="M12.8 8.3h2.7M8.5 13h7" /><Drop x={9.3} y={8.3} s={0.72} /></>,
  clock: <><circle cx="12" cy="12" r="8.25" /><path d="M12 7.2v4.5l3 2" /></>,
  shield: <><path d="M12 3.5c2.2 1.7 4.7 2.5 7.5 2.6 0 7-2 11.9-7.5 14.4C6.5 18 4.5 13.1 4.5 6.1 7.3 6 9.8 5.2 12 3.5Z" /><Drop x={12} y={11.8} s={1.1} /></>,
  chat: <><path d="M4 5.5h16v11h-8.3L7.5 20v-3.5H4v-11Z" /><Drop x={12} y={11} s={0.9} /></>,
  camera: <><path d="M3.5 7.8h4l1.5-2.3h6l1.5 2.3h4v11h-17v-11Z" /><circle cx="12" cy="13" r="3.4" /></>,
  copy: <><path d="M8.5 8.5h11v11h-11z" /><path d="M15.5 5.5v-1h-11v11h1" /></>,
  eye: <><path d="M2.7 12C5 8 8.2 6 12 6s7 2 9.3 6c-2.3 4-5.5 6-9.3 6s-7-2-9.3-6Z" /><Drop x={12} y={12} s={1.05} /></>,
  eyeOff: <><path d="M9.2 6.4A9.6 9.6 0 0 1 12 6c3.8 0 7 2 9.3 6-.8 1.4-1.7 2.5-2.7 3.4M15.3 17.4A9.3 9.3 0 0 1 12 18c-3.8 0-7-2-9.3-6 .9-1.6 2-2.9 3.3-3.9M4 4l16 16" /></>,
  arrow: <path d="M4 12h15.5M13.5 6l6 6-6 6" />,
  up: <path d="M12 20V4.5M6 10.5l6-6 6 6" />,
  down: <path d="m5.5 9 6.5 6.5L18.5 9" />,
  check: <path d="m4.5 12.8 5 5L19.5 7" />,
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  download: <path d="M12 4v11.5M6.5 10.5l5.5 5.5 5.5-5.5M4.5 20h15" />,
  turn: <><path d="M4.5 12a7.5 7.5 0 0 1 13.2-4.9l1.8 2M19.5 4.5v4.6h-4.6" /><path d="M19.5 12a7.5 7.5 0 0 1-13.2 4.9l-1.8-2M4.5 19.5v-4.6h4.6" /></>,
  warn: <><path d="M12 4 2.8 19.7h18.4L12 4Z" /><path d="M12 10v4.2M12 16.9v.1" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.6-4 3.5-6 7.5-6s6.9 2 7.5 6" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof art;
export const iconNames = Object.keys(art) as IconName[];

export function Icon({ name, size = 24, label }: { name: IconName; size?: number; label?: string }) {
  return (
    <svg
      className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {art[name]}
    </svg>
  );
}
