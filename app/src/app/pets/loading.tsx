export default function Loading() {
  return (
    <div className="page wrap" aria-busy="true"><h1>Pets</h1><p className="sr" role="status">Loading pets</p>
      <div className="wait" style={{ margin: '32px 0 40px' }}><span style={{ height: 82, maxWidth: 860 }} /></div>
      <div className="pets">{Array.from({ length: 8 }, (_, i) => <div key={i} className="wait"><span style={{ height: 'auto', aspectRatio: '4 / 5', borderRadius: 20 }} /><span style={{ width: '50%' }} /><span style={{ width: '75%' }} /></div>)}</div>
    </div>
  );
}
