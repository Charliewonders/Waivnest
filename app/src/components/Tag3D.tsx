'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * The signature object: a price tag that turns into a name tag. It hangs from
 * the top of the page, swings with the pointer, and turns over when pressed.
 * Without WebGL, or with reduced motion, a flat tag does the same job.
 */
export function Tag3D({ fee, name, covered }: { fee: string; name: string; covered: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const turn = useRef<(side: boolean) => void>(() => {});
  const [back, setBack] = useState(covered);
  const [ready, setReady] = useState(false);
  const first = useRef(covered);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stop = () => {};
    let gone = false;
    const start = async () => {
      try {
        const { hangTag } = await import('./tag-scene');
        if (gone || !canvas.current || !box.current) return;
        await document.fonts.ready;
        const scene = hangTag(canvas.current, box.current, { fee, name, back: first.current });
        turn.current = scene.turn; stop = scene.stop; setReady(true);
      } catch { /* the flat tag stays */ }
    };
    const idle = 'requestIdleCallback' in window ? requestIdleCallback(() => void start(), { timeout: 1200 }) : setTimeout(() => void start(), 300);
    return () => { gone = true; stop(); if ('cancelIdleCallback' in window) cancelIdleCallback(idle as number); else clearTimeout(idle); };
  }, [fee, name]);

  return (
    <div className="tag3d" ref={box}>
      {!ready && <div className="flat-tag" aria-hidden="true"><span className={back ? 'tag covered' : 'tag need'} style={back ? undefined : { background: '#fff' }}>{back ? <>{name}<br />goes home</> : <>{fee}<br />to adopt</>}</span></div>}
      <canvas ref={canvas} aria-hidden="true" style={{ opacity: ready ? 1 : 0 }} />
      <button type="button" onClick={() => { setBack(!back); turn.current(!back); }} aria-label={back ? `The tag reads ${name} goes home. Turn it over` : `The tag reads ${fee} to adopt. Turn it over`} />
    </div>
  );
}
