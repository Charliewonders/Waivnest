'use client';
export default function Trouble({ reset }: { error: Error; reset: () => void }) {
  return <div className="page wrap"><div className="narrow stack-l"><h1>This page could not load</h1><p className="lead">The problem is on our side. Your gifts and listings are safe.</p><div className="actions"><button className="button" type="button" onClick={reset}>Load it again</button></div></div></div>;
}
