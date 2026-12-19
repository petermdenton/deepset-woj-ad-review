"use client";

import { useEffect, useRef, useState } from "react";
import { CopyPanels } from "./copy-panels.jsx";
import { formatTimestamp, formatWhen } from "../lib/format.js";
import { signoffRoster, statusLabel } from "../lib/status.js";
import { threadComments } from "../lib/threads.js";

const V1_CUTOFF = "2026-12-19T00:00:00.000Z";

function isV1Item(iso) {
  return typeof iso === "string" && iso.length > 0 && iso < V1_CUTOFF;
}

export function AdDetail({ token, ad, reviewers, name, onReview }) {
  const videoRef = useRef(null);
  const copyRef = useRef(null);
  const pendingSeek = useRef(null);
  const [viewingPrev, setViewingPrev] = useState(false);
  const activeCut = viewingPrev && ad.previous_version ? ad.previous_version : ad;
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(ad.runtime_s || 20);
  const [playing, setPlaying] = useState(false);
  const [composer, setComposer] = useState({ kind: "closed" });
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeId, setActiveId] = useState(null);
  const [flash, setFlash] = useState(null);
  const mine = ad.signoffs.find((row) => row.reviewer_name.toLowerCase() === (name || "").toLowerCase());
  const stamp = mine?.updated_at ?? "";
  const [chosen, setChosen] = useState(mine?.status ?? "");
  const [note, setNote] = useState(mine?.note ?? "");

  useEffect(() => {
    setChosen(mine?.status ?? "");
    setNote(mine?.note ?? "");
  }, [name, stamp]);

  useEffect(() => {
    function onKey(event) {
      if (event.code !== "Space") return;
      const target = event.target;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || target?.isContentEditable) {
        return;
      }
      event.preventDefault();
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) void el.play().catch(() => undefined);
      else el.pause();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!flash) return undefined;
    const id = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(id);
  }, [flash]);

  const knownDuration = duration || ad.runtime_s || 20;
  const threads = threadComments(ad.comments);
  const roster = signoffRoster(reviewers, ad.signoffs, name);

  function seek(next) {
    const el = videoRef.current;
    if (!el || !Number.isFinite(el.duration)) {
      pendingSeek.current = next;
      setTime(next);
      return;
    }
    pendingSeek.current = null;
    el.currentTime = Math.min(Math.max(0, next), el.duration || next);
    setTime(el.currentTime);
  }

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => undefined);
    else el.pause();
  }

  function switchVersion(toPrev) {
    setViewingPrev(toPrev);
    const el = videoRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setTime(0);
    setPlaying(false);
  }

  function restart() {
    const el = videoRef.current;
    if (!el) return;
    setTime(0);
    if (!Number.isFinite(el.duration)) pendingSeek.current = 0;
    else {
      pendingSeek.current = null;
      el.pause();
      el.currentTime = 0;
    }
    const pending = el.play();
    if (pending && typeof pending.catch === "function") pending.catch(() => undefined);
  }

  function openVideoComment() {
    const el = videoRef.current;
    const at = el?.currentTime ?? time;
    el?.pause();
    setComposer({ kind: "video", time: at });
    setDraft("");
    setError("");
  }

  function openTextComment() {
    const snippet = selectionInside(copyRef.current);
    const source = snippet ? fieldFromSelection(copyRef.current) : "";
    setComposer({ kind: "text", snippet, source });
    setDraft("");
    setError("");
  }

  async function saveComment() {
    if (!name) {
      setError("Enter your name before leaving a note.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        variant_id: ad.id,
        author_name: name,
        body: draft,
        parent_id: composer.kind === "reply" ? composer.parentId : null,
        anchor: composer.kind === "video" ? "video" : composer.kind === "text" ? "text" : null,
        timestamp_sec: composer.kind === "video" ? composer.time : null,
        snippet: composer.kind === "text" ? composer.snippet : null,
        snippet_source: composer.kind === "text" ? composer.source : null,
      };
      const response = await fetch(`/api/review/${encodeURIComponent(token)}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.review) {
        setError(data.error || "Couldn't save that comment.");
        return;
      }
      onReview(data.review);
      setDraft("");
      setComposer({ kind: "closed" });
    } catch {
      setError("Couldn't save that comment.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleResolved(id, resolved) {
    setError("");
    try {
      const response = await fetch(`/api/review/${encodeURIComponent(token)}/comments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resolved }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.review) {
        setError(data.error || "Couldn't update that note.");
        return;
      }
      onReview(data.review);
    } catch {
      setError("Couldn't update that note.");
    }
  }

  async function saveSignoff(event) {
    event.preventDefault();
    if (!name) {
      setError("Enter your name before saving a sign-off.");
      return;
    }
    if (!chosen) {
      setError("Choose Approve, Needs changes, or Reject.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/review/${encodeURIComponent(token)}/signoffs`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          variant_id: ad.id,
          author_name: name,
          status: chosen,
          note,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.review) {
        setError(data.error || "Couldn't save that sign-off.");
        return;
      }
      onReview(data.review);
    } catch {
      setError("Couldn't save that sign-off.");
    } finally {
      setSaving(false);
    }
  }

  function focusComment(comment) {
    setActiveId(comment.id);
    if (comment.timestamp_sec != null) seek(comment.timestamp_sec);
    const snippet = typeof comment.snippet === "string" ? comment.snippet.trim() : "";
    if (snippet && comment.snippet_source) setFlash({ where: comment.snippet_source, snippet, n: Date.now() });
    document.getElementById(`comment-${comment.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  return (
    <article className="detail" data-ad={ad.id}>
      <p className="back-row">
        <a href={`/r/${encodeURIComponent(token)}`}>All four ads</a>
      </p>
      <header className="detail-head">
        <div className="detail-head-row">
          <div>
            <p className="eyebrow">
              {activeCut.version} · {ad.runtime_s}s{viewingPrev ? " · Previous version" : " · Latest"}
            </p>
            <h1>{ad.title}</h1>
          </div>
          {ad.previous_version ? (
            <div className="version-switch" role="group" aria-label="Ad version">
              <button
                type="button"
                className={!viewingPrev ? "version-pill active" : "version-pill"}
                aria-pressed={!viewingPrev}
                onClick={() => switchVersion(false)}
              >
                {ad.version} (Latest)
              </button>
              <button
                type="button"
                className={viewingPrev ? "version-pill active" : "version-pill"}
                aria-pressed={viewingPrev}
                onClick={() => switchVersion(true)}
              >
                {ad.previous_version.version} (Previous)
              </button>
            </div>
          ) : null}
        </div>
        {activeCut.review_note ? (
          <p className="review-note" data-copy-field="review_note">
            {activeCut.review_note}
          </p>
        ) : null}
      </header>

      <div className="stage">
        <div className="player">
          <video
            key={activeCut.video_url}
            ref={videoRef}
            src={activeCut.video_url}
            poster={activeCut.poster_url}
            playsInline
            controls
            preload="metadata"
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(event) => {
              if (pendingSeek.current != null) return;
              setTime(event.currentTarget.currentTime);
            }}
            onLoadedMetadata={(event) => {
              const el = event.currentTarget;
              setDuration(Number.isFinite(el.duration) ? el.duration : ad.runtime_s);
              if (pendingSeek.current == null) return;
              const next = pendingSeek.current;
              pendingSeek.current = null;
              const max = Number.isFinite(el.duration) ? el.duration : next;
              el.currentTime = Math.min(Math.max(0, next), max);
              setTime(el.currentTime);
            }}
          />
        </div>
        <div className="transport">
          <div className="transport-row">
            <button type="button" className="button button-quiet" onClick={togglePlay}>
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" className="button button-ghost" onClick={restart}>
              Restart
            </button>
            <p className="clock">
              {formatTimestamp(time)}
              <span> / {formatTimestamp(knownDuration)}</span>
            </p>
          </div>
          <div className="transport-row">
            <button type="button" className="button" onClick={openVideoComment}>
              Comment at {formatTimestamp(time)}
            </button>
            <button
              type="button"
              className="button button-quiet"
              onMouseDown={(event) => event.preventDefault()}
              onClick={openTextComment}
            >
              Comment on the text
            </button>
          </div>
          <Timeline
            duration={knownDuration}
            time={time}
            frames={threads.onCut}
            activeId={activeId}
            onSeek={(next) => {
              seek(next);
              setActiveId(null);
            }}
            onMarker={focusComment}
          />
          <p className="hint">Space plays and pauses. Notes on a frame sit on the timeline. Select a phrase, then comment on the text, to pin a note to it.</p>
        </div>
      </div>

      {composer.kind === "video" || composer.kind === "text" ? (
        <CommentBox
          title={composer.kind === "video" ? `Comment at ${formatTimestamp(composer.time)}` : "Comment on the text"}
          detail={
            composer.kind === "video"
              ? ad.title
              : composer.snippet
                ? `Pinned to “${composer.snippet}”`
                : "About the written ad. Select a phrase first if you want the note pinned to it."
          }
          draft={draft}
          saving={saving}
          placeholder={composer.kind === "video" ? "What should change in this frame?" : "What should change in the copy?"}
          onDraft={setDraft}
          onCancel={() => {
            setComposer({ kind: "closed" });
            setDraft("");
            setError("");
          }}
          onSave={() => void saveComment()}
        />
      ) : null}

      <div ref={copyRef}>
        <CopyPanels ad={activeCut} flash={flash} />
      </div>

      <section className="notes">
        <h2>Notes</h2>
        <p className="hint">Visible to everyone on this link, including replies. Resolved notes stay visible.</p>
        {threads.onCut.length + threads.onText.length === 0 ? (
          <p className="empty">No notes yet. Pause on a frame, or comment on the text.</p>
        ) : (
          <>
            <CommentGroup
              label="On the cut"
              comments={threads.onCut}
              replies={threads.replies}
              activeId={activeId}
              composer={composer}
              draft={draft}
              saving={saving}
              onOpen={focusComment}
              onReply={(parentId) => {
                setComposer({ kind: "reply", parentId });
                setDraft("");
                setError("");
              }}
              onDraft={setDraft}
              onCancel={() => setComposer({ kind: "closed" })}
              onSave={() => void saveComment()}
              onResolve={(id, resolved) => void toggleResolved(id, resolved)}
            />
            <CommentGroup
              label="On the text"
              comments={threads.onText}
              replies={threads.replies}
              activeId={activeId}
              composer={composer}
              draft={draft}
              saving={saving}
              onOpen={focusComment}
              onReply={(parentId) => {
                setComposer({ kind: "reply", parentId });
                setDraft("");
                setError("");
              }}
              onDraft={setDraft}
              onCancel={() => setComposer({ kind: "closed" })}
              onSave={() => void saveComment()}
              onResolve={(id, resolved) => void toggleResolved(id, resolved)}
            />
          </>
        )}
      </section>

      <form className="signoff" onSubmit={(event) => void saveSignoff(event)}>
        <h2>Sign-off</h2>
        <p className="hint">One sign-off per reviewer on this ad. Saving again updates yours.</p>
        <ul className="roster">
          {roster.map((person) => (
            <li key={person.name} data-status={person.status}>
              <div>
                <strong>
                  {person.name}
                  {isV1Item(person.updated_at) ? <span className="v1-tag">V1</span> : null}
                </strong>
                <span>{statusLabel(person.status)}</span>
              </div>
              {person.note ? <p>{person.note}</p> : null}
              {person.updated_at ? <p className="hint">{formatWhen(person.updated_at)}</p> : null}
            </li>
          ))}
        </ul>
        <div className="choices" role="group" aria-label={name ? `Sign-off for ${name}` : "Sign-off"}>
          <StatusButton current={chosen} value="approve" onPick={setChosen}>
            Approve
          </StatusButton>
          <StatusButton current={chosen} value="changes" onPick={setChosen}>
            Needs changes
          </StatusButton>
          <StatusButton current={chosen} value="reject" onPick={setChosen}>
            Reject
          </StatusButton>
        </div>
        <label className="note-label">
          Optional note
          <textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} />
        </label>
        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving…" : "Save sign-off"}
        </button>
      </form>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </article>
  );
}

function StatusButton({ current, value, onPick, children }) {
  return (
    <button type="button" className="choice" aria-pressed={current === value} onClick={() => onPick(value)}>
      {children}
    </button>
  );
}

function Timeline({ duration, time, frames, activeId, onSeek, onMarker }) {
  const ratio = duration ? Math.min(1, Math.max(0, time / duration)) : 0;
  return (
    <div className="timeline">
      <div className="timeline-track" aria-hidden="true">
        <span style={{ width: `${ratio * 100}%` }} />
      </div>
      <button
        type="button"
        className="timeline-hit"
        aria-label="Seek"
        onClick={(event) => {
          if (!duration) return;
          const rect = event.currentTarget.getBoundingClientRect();
          onSeek(((event.clientX - rect.left) / rect.width) * duration);
        }}
      />
      {duration
        ? frames.map((comment) => {
            if (comment.timestamp_sec == null) return null;
            const left = Math.min(100, Math.max(0, (comment.timestamp_sec / duration) * 100));
            return (
              <button
                key={comment.id}
                type="button"
                className={activeId === comment.id ? "marker on" : "marker"}
                data-resolved={comment.resolved ? "true" : "false"}
                style={{ left: `${left}%` }}
                aria-label={`${comment.author_name} at ${formatTimestamp(comment.timestamp_sec)}`}
                onClick={() => onMarker(comment)}
              />
            );
          })
        : null}
    </div>
  );
}

function CommentBox({ title, detail, draft, saving, placeholder, onDraft, onCancel, onSave }) {
  return (
    <form
      className="composer"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      <h2>{title}</h2>
      <p className="hint">{detail}</p>
      <textarea value={draft} onChange={(event) => onDraft(event.target.value)} placeholder={placeholder} maxLength={2000} required />
      <div className="row">
        <button type="submit" className="button" disabled={saving}>
          {saving ? "Saving…" : "Save comment"}
        </button>
        <button type="button" className="button button-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function CommentGroup({ label, comments, replies, activeId, composer, draft, saving, onOpen, onReply, onDraft, onCancel, onSave, onResolve }) {
  if (comments.length === 0) return null;
  return (
    <section className="comment-group">
      <h3>{label}</h3>
      <ul>
        {comments.map((comment) => (
          <li key={comment.id} id={`comment-${comment.id}`}>
            <article className={activeId === comment.id ? "thread on" : "thread"} data-resolved={comment.resolved ? "true" : "false"}>
              <button type="button" className="thread-open" onClick={() => onOpen(comment)}>
                <span className="thread-meta">
                  <strong>
                    {comment.author_name}
                    {isV1Item(comment.created_at) ? <span className="v1-tag">V1</span> : null}
                  </strong>
                  <span>
                    {comment.resolved ? <em>Resolved</em> : null}
                    {comment.timestamp_sec != null ? formatTimestamp(comment.timestamp_sec) : formatWhen(comment.created_at)}
                  </span>
                </span>
                {comment.snippet ? <span className="snippet">“{comment.snippet}”</span> : null}
                <span className="thread-body">{comment.body}</span>
              </button>
              <div className="thread-foot">
                <button type="button" className="text-button" onClick={() => onResolve(comment.id, !comment.resolved)}>
                  {comment.resolved ? "Reopen" : "Resolve"}
                </button>
                {(replies.get(comment.id) ?? []).map((reply) => (
                  <div key={reply.id} className="reply">
                    <p>
                      <strong>{reply.author_name}</strong>
                      <span> · {formatWhen(reply.created_at)}</span>
                    </p>
                    <p>{reply.body}</p>
                  </div>
                ))}
                {composer.kind === "reply" && composer.parentId === comment.id ? (
                  <form
                    className="reply-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      onSave();
                    }}
                  >
                    <textarea value={draft} onChange={(event) => onDraft(event.target.value)} placeholder="Reply" maxLength={2000} required />
                    <div className="row">
                      <button type="submit" className="button" disabled={saving}>
                        {saving ? "Saving…" : "Reply"}
                      </button>
                      <button type="button" className="button button-ghost" onClick={onCancel}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button type="button" className="text-button" onClick={() => onReply(comment.id)}>
                    Reply
                  </button>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}

function fieldFromSelection(root) {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return "";
  const node = selection.getRangeAt(0).commonAncestorContainer;
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (!element || !root?.contains(element)) return "";
  return element.closest("[data-copy-field]")?.getAttribute("data-copy-field") || "";
}

function selectionInside(root) {
  if (!root || typeof window === "undefined") return "";
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return "";
  const node = selection.getRangeAt(0).commonAncestorContainer;
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (!element || !root.contains(element)) return "";
  return selection.toString().trim().replace(/\s+/g, " ").slice(0, 500);
}
