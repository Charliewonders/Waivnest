import { PRODUCT_NAME, TAGLINE } from '../domain/config';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <p className="footer-wordmark">
            <img
              className="footer-logo"
              src="/brand/waivnest-wordmark.svg"
              alt={PRODUCT_NAME}
              width="168"
              height="29"
            />
          </p>
          <p>
            {TAGLINE} A gift is held against an adoption fee and paid to the
            rescuer only when an adoption completes. Unused money rolls to
            the next animal in the book.
          </p>
        </div>
        <div>
          <p className="small">
            This is a sandbox. No real money moves and no card is charged.
            Every animal, fee, rescuer and outcome here is synthetic. No live
            listings were copied or scraped.
          </p>
        </div>
        <div>
          <p className="small">
            Built for PetFinder.my, shelters and rescuers as a hackathon
            entry. This independent demo does not imply endorsement,
            partnership or a live integration with PetFinder.my.
          </p>
          <p className="small muted">Last updated 24 December 2026.</p>
        </div>
      </div>
    </footer>
  );
}
