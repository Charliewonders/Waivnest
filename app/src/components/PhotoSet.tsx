'use client';

import { useState } from 'react';
import { blurredUpload } from './blur';

/** A rescuer's own photos. The small ones choose which is shown large, and it slides in from the side it stands on. */
export function PhotoSet({ urls, alt }: { urls: string[]; alt: string }) {
  const [{ at, way }, setAt] = useState({ at: 0, way: '' });
  /* eslint-disable @next/next/no-img-element -- already resized when uploaded */
  return (
    <div className="photo-set">
      <div className="photo"><img key={urls[at]} className={way && `${way} turn0`} src={urls[at]} alt={urls.length > 1 ? `${alt}, photo ${at + 1} of ${urls.length}` : alt} fetchPriority="high" style={blurredUpload(urls[at]!)} /></div>
      {urls.length > 1 && <div className="thumbs">{urls.map((u, i) => (
        <button key={u} type="button" onClick={() => i !== at && setAt({ at: i, way: i > at ? 'forward' : 'back' })} aria-label={`Show photo ${i + 1}`} aria-pressed={i === at}><img src={u} alt="" loading="lazy" style={blurredUpload(u)} /></button>
      ))}</div>}
    </div>
  );
}
