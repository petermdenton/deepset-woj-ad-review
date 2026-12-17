export function Header({ actions, homeHref }) {
  const mark = (
    <>
      <span className="brand-mark">deepset</span>
      <span className="brand-sub">LinkedIn short-cut ads</span>
    </>
  );
  return (
    <header className="topbar">
      <div className="topbar-inner">
        {homeHref ? (
          <a className="brand" href={homeHref}>
            {mark}
          </a>
        ) : (
          <div className="brand">{mark}</div>
        )}
        {actions ? <div className="topbar-actions">{actions}</div> : null}
      </div>
    </header>
  );
}
