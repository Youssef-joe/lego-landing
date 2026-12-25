// Numbers from running `brico scan` on ScienceWerx's own projects (Dec 2026).
export default function ProofStrip() {
  return (
    <>
      <section className="proof reveal" id="proof">
        <div className="container">
          <p className="section-eyebrow reveal">We ran it on our own code first</p>
          <div className="proof-cards">
            <div className="proof-card reveal">
              <div className="proof-num">27</div>
              <p className="proof-desc">projects scanned with one command</p>
            </div>
            <div className="proof-card reveal" data-delay="1">
              <div className="proof-num">30</div>
              <p className="proof-desc">features we had built again from scratch</p>
            </div>
            <div className="proof-card reveal" data-delay="2">
              <div className="proof-num">669 h</div>
              <p className="proof-desc">of work in those second copies</p>
            </div>
          </div>
          <div className="sage-bar reveal">
            Plus 71 modules copied between projects, now flagged to keep in sync.
            <a href="/duplicates" className="btn-text">Count yours →</a>
          </div>
        </div>
      </section>
    </>
  );
}
