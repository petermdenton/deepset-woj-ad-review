export function CopyPanels({ ad, flash }) {
  return (
    <div className="copy-grid">
      <section className="panel" aria-labelledby="cards-heading">
        <p className="eyebrow">On the video</p>
        <h2 id="cards-heading">On-video card copy</h2>
        <ol className="card-list">
          {ad.cards.map((lines, index) => {
            const where = `card-${index + 1}`;
            return (
              <li key={where} data-copy-field={where} className={flash?.where === where ? "flash" : undefined}>
                <span className="card-index">Card {index + 1}</span>
                <p className="card-copy">
                  {lines.map((line, lineIndex) => (
                    <span key={`${where}-${lineIndex}`} className="card-line">
                      {line}
                    </span>
                  ))}
                </p>
                {ad.card_note && ad.card_note.card === index + 1 ? <CardNote note={ad.card_note} flash={flash} /> : null}
              </li>
            );
          })}
        </ol>
      </section>
      <section className="panel" aria-labelledby="linkedin-heading">
        <p className="eyebrow">In the post</p>
        <h2 id="linkedin-heading">LinkedIn post copy</h2>
        <CopyBlock label="Introductory text" where="intro" flash={flash}>
          <p>{ad.linkedin.intro}</p>
        </CopyBlock>
        <CopyBlock label="Headline" where="headline" flash={flash}>
          <p className="headline-copy">{ad.linkedin.headline}</p>
        </CopyBlock>
        {ad.linkedin.headline_alt ? (
          <CopyBlock label="Alternate headline" where="headline_alt" flash={flash}>
            <p>{ad.linkedin.headline_alt}</p>
          </CopyBlock>
        ) : null}
        <CopyBlock label="CTA" where="cta" flash={flash}>
          <p className="cta-specimen">{ad.linkedin.cta}</p>
        </CopyBlock>
        <CopyBlock label="Destination URL" where="destination_url" flash={flash}>
          <p>
            <a href={ad.linkedin.destination_url}>{ad.linkedin.destination_url}</a>
          </p>
        </CopyBlock>
      </section>
    </div>
  );
}

function CopyBlock({ label, where, flash, children }) {
  return (
    <div className={flash?.where === where ? "copy-block flash" : "copy-block"} data-copy-field={where}>
      <h3>{label}</h3>
      {children}
    </div>
  );
}

function CardNote({ note, flash }) {
  return (
    <details className={flash?.where === "card_note" ? "card-note flash" : "card-note"} data-copy-field="card_note">
      <summary>Unrendered Card {note.card} alternatives</summary>
      <p>{note.summary}</p>
      <ol>
        {note.options.map((option) => (
          <li key={option.text}>
            {option.mark ? <span className="mark">{option.mark}</span> : null}
            {option.text}
          </li>
        ))}
      </ol>
    </details>
  );
}
