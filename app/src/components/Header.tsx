import { PRODUCT_NAME, SANDBOX_LABEL } from '../domain/config';

export type View = 'home' | 'animals' | 'cover' | 'ledger' | 'proof' | 'claims';

interface HeaderProps {
  view: View;
  onNavigate: (view: View) => void;
}

const NAV: { view: View; label: string }[] = [
  { view: 'home', label: 'Home' },
  { view: 'animals', label: 'Animals' },
  { view: 'cover', label: 'Cover fees' },
  { view: 'ledger', label: 'Ledger' },
  { view: 'proof', label: 'Proof' },
  { view: 'claims', label: 'Claims' },
];

export default function Header({ view, onNavigate }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <button
          type="button"
          className="wordmark"
          onClick={() => onNavigate('home')}
          aria-label={`${PRODUCT_NAME}, go to home`}
        >
          <img
            className="wordmark-logo"
            src="/brand/waivnest-wordmark.svg"
            alt={PRODUCT_NAME}
            width="196"
            height="34"
          />
        </button>
        <nav className="main-nav" aria-label="Main">
          {NAV.map((item) => (
            <button
              key={item.view}
              type="button"
              className="nav-link"
              aria-current={view === item.view ? 'page' : undefined}
              onClick={() => onNavigate(item.view)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <span className="stamp header-sandbox">{SANDBOX_LABEL}</span>
      </div>
    </header>
  );
}
