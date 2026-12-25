import type { Metadata } from 'next';
import { MessageForm } from '@/components/forms';
import { Icon } from '@/components/Icon';
import { QUESTIONS } from '@/lib/content';

export const metadata: Metadata = { title: 'Help', description: 'Questions about giving, covers, adoptions and payouts, and how to reach us.', alternates: { canonical: '/help' } };

export default function Help() {
  return (
    <div className="page wrap stack-l">
      <h1>Help</h1>
      <div className="rows">{QUESTIONS.map((x) => <details className="ask" key={x.q}><summary>{x.q}<Icon name="down" /></summary><div><p>{x.a}</p></div></details>)}</div>
      <section id="message" className="two start" style={{ paddingTop: 48 }}>
        <div className="stack"><h2>Write to us</h2><p className="lead">Ask anything, or tell us about a problem with a gift, a listing or a pet.</p></div>
        <MessageForm />
      </section>
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: QUESTIONS.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })) }) }} />
    </div>
  );
}
