'use client';

import { useState } from 'react';
import { useFeed } from '@/lib/useFeed';
import { deleteFeed, updateFeed } from '@/lib/api';
import type { Feed } from '@/lib/types';

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function FeedCard({ feed }: { feed: Feed }) {
  const [editing, setEditing] = useState(false);
  const [author, setAuthor] = useState(feed.author);
  const [message, setMessage] = useState(feed.message);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function startEdit() {
    setAuthor(feed.author);
    setMessage(feed.message);
    setError(null);
    setEditing(true);
  }

  async function save() {
    if (busy) return;
    setError(null);
    if (!author.trim() || !message.trim()) {
      setError('Author and message are required.');
      return;
    }
    setBusy(true);
    try {
      await updateFeed(feed._id, { author: author.trim(), message: message.trim() });
      setEditing(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to update');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    if (!confirm(`Delete this post by ${feed.author}?`)) return;
    setBusy(true);
    setError(null);
    try {
      await deleteFeed(feed._id);
    } catch (err: any) {
      setError(err?.message || 'Failed to delete');
      setBusy(false);
    }
  }

  return (
    <article className="card">
      <div className="meta">
        <span className="author">{feed.author}</span>
        <span>{formatTime(feed.createdAt)}</span>
      </div>

      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <input
            type="text"
            value={author}
            maxLength={80}
            onChange={(e) => setAuthor(e.target.value)}
            disabled={busy}
          />
          <textarea
            value={message}
            maxLength={500}
            onChange={(e) => setMessage(e.target.value)}
            disabled={busy}
          />
          {error && <div className="alert" role="alert">{error}</div>}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={save} disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
            <button className="btn" onClick={() => setEditing(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="body">{feed.message}</div>
          {error && (
            <div className="alert" role="alert" style={{ marginTop: 8 }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button className="btn" onClick={startEdit} disabled={busy}>
              Edit
            </button>
            <button className="btn" onClick={remove} disabled={busy}>
              {busy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </>
      )}
    </article>
  );
}

export default function FeedList() {
  const { items, status, error, conn, refresh } = useFeed();

  return (
    <section>
      <div className="status" aria-live="polite">
        <span className={`dot ${conn}`} />
        <span>
          {conn === 'online' && 'Live'}
          {conn === 'offline' && 'Reconnecting…'}
          {conn === 'connecting' && 'Connecting…'}
        </span>
      </div>

      {status === 'error' && (
        <div className="alert" role="alert">
          {error}{' '}
          <button className="btn" style={{ marginLeft: 8 }} onClick={refresh}>
            Retry
          </button>
        </div>
      )}

      {status === 'loading' && items.length === 0 && (
        <>
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="muted">No feeds yet. Add one from the Admin page.</p>
      )}

      {items.map((feed) => (
        <FeedCard key={feed._id} feed={feed} />
      ))}
    </section>
  );
}
