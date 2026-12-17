"use client";

import { useEffect, useState } from "react";
import { Header } from "./header.jsx";
import { formatTimestamp, formatWhen } from "../lib/format.js";
import { statusLabel } from "../lib/status.js";

export function AdminApp() {
  const [state, setState] = useState({ status: "loading" });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/session", { cache: "no-store" });
    if (response.status === 401) {
      setState({ status: "signed-out" });
      return;
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setState({ status: "signed-out" });
      setError(data.error || "Couldn't open the admin view.");
      return;
    }
    setState({ status: "in", session: data });
  }

  useEffect(() => {
    let stopped = false;
    void (async () => {
      const response = await fetch("/api/admin/session", { cache: "no-store" });
      if (stopped) return;
      if (response.status === 401) {
        setState({ status: "signed-out" });
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setState({ status: "signed-out" });
        setError(data.error || "Couldn't open the admin view.");
        return;
      }
      setState({ status: "in", session: data });
    })();
    return () => {
      stopped = true;
    };
  }, []);

  async function login(event) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "That password is not right.");
      return;
    }
    setPassword("");
    await load();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setState({ status: "signed-out" });
  }

  const session = state.status === "in" ? state.session : null;
  const reviewUrl = session?.review_path && typeof window !== "undefined" ? `${window.location.origin}${session.review_path}` : "";

  return (
    <div className="page">
      <Header />
      <main className="admin">
        <p className="eyebrow">Admin</p>
        <h1>Comments and sign-offs</h1>
        <p className="lede">Reviewers use the private link. This password is only for export.</p>
        {state.status === "loading" ? <p>Checking the session…</p> : null}
        {state.status === "signed-out" ? (
          <form className="gate-form" onSubmit={(event) => void login(event)}>
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
            <button type="submit" className="button">
              Continue
            </button>
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
          </form>
        ) : null}
        {session ? (
          <div className="admin-panel">
            <p>
              Review link <a href={session.review_path}>{reviewUrl || session.review_path}</a>
            </p>
            <p className="hint">
              {session.counts.comments} comments · {session.counts.open_notes} open notes · {session.counts.signoffs} sign-offs
            </p>
            <div className="row">
              <a className="button" href="/api/admin/export?format=json">
                Download JSON
              </a>
              <a className="button button-quiet" href="/api/admin/export?format=csv">
                Download CSV
              </a>
              <button type="button" className="button button-ghost" onClick={() => void logout()}>
                Log out
              </button>
            </div>
            <h2>Comments</h2>
            {session.comments.length === 0 ? (
              <p className="empty">No comments yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>Author</th>
                      <th>Where</th>
                      <th>Note</th>
                      <th>Resolved</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {session.comments.map((comment) => (
                      <tr key={comment.id}>
                        <td>
                          {comment.ad_title} {comment.version}
                        </td>
                        <td>{comment.author_name}</td>
                        <td>
                          {comment.parent_id ? "Reply" : comment.anchor === "video" ? formatTimestamp(comment.timestamp_sec) : "Text"}
                          {comment.snippet ? ` · ${comment.snippet}` : ""}
                        </td>
                        <td>{comment.body}</td>
                        <td>{comment.parent_id ? "" : comment.resolved ? "Resolved" : "Open"}</td>
                        <td>{formatWhen(comment.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <h2>Sign-offs</h2>
            {session.signoffs.length === 0 ? (
              <p className="empty">No sign-offs yet.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Ad</th>
                      <th>Reviewer</th>
                      <th>Status</th>
                      <th>Note</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {session.signoffs.map((signoff) => (
                      <tr key={signoff.id}>
                        <td>
                          {signoff.ad_title} {signoff.version}
                        </td>
                        <td>{signoff.reviewer_name}</td>
                        <td>{statusLabel(signoff.status)}</td>
                        <td>{signoff.note}</td>
                        <td>{formatWhen(signoff.updated_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : null}
      </main>
    </div>
  );
}
