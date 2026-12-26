import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Example payment page', robots: { index: false } };

export default function ExamplePayment() {
  return (
    <div className="page wrap"><div className="narrow stack">
      <h1 className="calm">Example payment page</h1>
      <p className="lead">For a real pet, this button opens the rescuer’s own payment page. Nothing is charged here.</p>
      <p>Close this tab, go back to your promise and press the button that says you have paid.</p>
    </div></div>
  );
}
