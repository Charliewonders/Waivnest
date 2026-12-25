'use client';

import { useState } from 'react';

/** A rescuer's own photos. The small ones choose which is shown large. */
export function PhotoSet({ urls, alt }: { urls: string[]; alt: string }) {
  const [at, setAt] = useState(0);
  /* eslint-disable @next/next/no-img-element -- already resized when uploaded */
  return (
    <div className="photo-set">
      <div className="photo"><img src={urls[at]} alt={urls.length > 1 ? `${alt}, photo ${at + 1} of ${urls.length}` : alt} fetchPriority="high" /></div>
      {urls.length > 1 && <div className="thumbs">{urls.map((u, i) => (
        <button key={u} type="button" onClick={() => setAt(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === at}><img src={u} alt="" loading="lazy" /></button>
      ))}</div>}
    </div>
  );
}
