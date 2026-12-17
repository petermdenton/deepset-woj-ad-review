"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AdDetail } from "./ad-detail.jsx";
import { Header } from "./header.jsx";
import { reviewerNameKey } from "../lib/name-key.js";
import { adStatus } from "../lib/status.js";

function subscribe(onStoreChange) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function ReviewApp({ token, initial, adId = "" }) {
  const [review, setReview] = useState(initial);
  const storedName = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(reviewerNameKey(token)) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const [nameOverride, setNameOverride] = useState(undefined);
  const name = nameOverride === undefined ? storedName : nameOverride;
  const [nameDraft, setNameDraft] = useState("");

  useEffect(() => {
    let stopped = false;
    async function tick() {
      if (document.hidden) return;
      const response = await fetch(`/api/review/${encodeURIComponent(token)}`, { cache: "no-store" });
      if (!response.ok || stopped) return;
      const data = await response.json();
      if (data.review) setReview(data.review);
    }
    const id = window.setInterval(() => void tick(), 8000);
    return () => {
      stopped = true;
      window.clearInterval(id);
    };
  }, [token]);

  function rememberName(value) {
    const next = value.trim().replace(/\s+/g, " ");
    if (!next) return;
    try {
      localStorage.setItem(reviewerNameKey(token), next);
    } catch {
      /* The name still sticks for this tab. */
    }
    document.documentElement.dataset.reviewerNamed = "1";
    setNameOverride(next);
  }

  function changeName() {
    setNameDraft(name || "");
    delete document.documentElement.dataset.reviewerNamed;
    setNameOverride("");
  }

  const ad = adId ? review.ads.find((item) => item.id === adId) : null;
  const homeHref = `/r/${encodeURIComponent(token)}`;

  return (
    <div className="page">
      <Header
        homeHref={homeHref}
        actions={
          name ? (
            <button type="button" className="name-button" onClick={changeName}>
              {name}
            </button>
          ) : null
        }
      />
      {!name ? (
        <div className="gate-layer" role="dialog" aria-modal="true" aria-labelledby="name-title">
          <form
            className="gate-card"
            onSubmit={(event) => {
              event.preventDefault();
              rememberName(nameDraft);
            }}
          >
            <p className="eyebrow">Your name</p>
            <h1 id="name-title">Who should we attach these notes to?</h1>
            <p className="lede">Everyone with this link sees the same comments. No account. The name stays in this browser.</p>
            <label htmlFor="reviewer-name">Name</label>
            <input
              id="reviewer-name"
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              maxLength={80}
              required
              autoFocus
              autoComplete="name"
            />
            <button type="submit" className="button">
              Continue
            </button>
          </form>
        </div>
      ) : null}
      <main id="overview" inert={name ? undefined : true}>
        {ad ? (
          <AdDetail token={token} ad={ad} reviewers={review.reviewers} name={name || ""} onReview={setReview} />
        ) : (
          <Overview token={token} review={review} />
        )}
        <footer className="colophon">
          <p>Private review for deepset. This is not an official deepset website.</p>
          <a href="/admin">Admin</a>
        </footer>
      </main>
    </div>
  );
}

function Overview({ token, review }) {
  return (
    <div className="wrap">
      <header className="intro-block">
        <p className="eyebrow">Four short cuts</p>
        <h1>{review.title}</h1>
        <p className="lede">Watch each cut, read the on-video cards and the LinkedIn post, then leave a note or a sign-off.</p>
      </header>
      <ul className="ad-grid">
        {review.ads.map((ad) => {
          const status = adStatus(ad);
          return (
            <li key={ad.id}>
              <a className="ad-card" href={`/r/${encodeURIComponent(token)}/${ad.id}`}>
                <img src={ad.poster_url} alt={`${ad.title} ${ad.version} opening frame`} width="1080" height="1080" />
                <div className="ad-card-meta">
                  <div>
                    <h2>{ad.title}</h2>
                    <p>
                      {ad.version} · {ad.runtime_s}s
                    </p>
                  </div>
                  <span className={`badge badge-${status.key}`}>{status.label}</span>
                </div>
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
