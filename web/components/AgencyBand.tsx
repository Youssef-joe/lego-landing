const POINTS = [
  ['See what you rebuilt', 'One report across every client project, with the hours. Hide client names when you share it.'],
  ['Reuse the best version', 'Port it into the next client’s project, checked against that project’s own build.'],
  ['Show the client', 'A receipt for every reuse: what was copied, what was checked, the hours it saved.'],
];

export default function AgencyBand() {
  return (
    <section id="agencies" className="section-gap">
      <div className="container">
        <div className="reveal" style={{ textAlign: 'center' }}>
          <span className="chip">For agencies and studios</span>
          <h2 style={{ maxWidth: '22ch', margin: '20px auto 0' }}>Every client gets login, invites and billing. Write them once.</h2>
        </div>
        <div className="reveal problem-grid">
          {POINTS.map(([title, body], i) => (
            <div key={title} className="card" style={{ background: ['var(--wash-ochre)', 'var(--wash-sage)', 'var(--wash-terracotta)'][i] }}>
              <h3>{title}</h3>
              <p style={{ marginTop: 12 }}>{body}</p>
            </div>
          ))}
        </div>
        <p className="reveal" style={{ textAlign: 'center', marginTop: 40 }}>
          <a href="/agencies" className="btn-fill">How agencies use BricoWerx</a>
        </p>
      </div>
    </section>
  );
}
