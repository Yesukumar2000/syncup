'use client';

import { useState, type FormEvent } from 'react';
import { postFeed } from '@/lib/api';

export default function AdminPage() {
  const [author, setAuthor] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSuccess(null);

    if (!author.trim() || !message.trim()) {
      setError('Author and message are required.');
      return;
    }

    setSubmitting(true);
    try {
      const feed = await postFeed({ author: author.trim(), message: message.trim() });
      setSuccess(`Posted as "${feed.author}". The Home page will update live.`);
      setMessage('');
    } catch (err: any) {
      setError(err?.message || 'Failed to post feed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <h2>Admin · Add Feed</h2>
      <form className="form" onSubmit={onSubmit}>
        {error && <div className="alert" role="alert">{error}</div>}
        {success && <div className="success" role="status">{success}</div>}

        <label htmlFor="author" className="muted">Author</label>
        <input
          id="author"
          type="text"
          value={author}
          maxLength={80}
          placeholder="Coach name"
          onChange={(e) => setAuthor(e.target.value)}
          disabled={submitting}
        />

        <label htmlFor="message" className="muted">Message</label>
        <textarea
          id="message"
          value={message}
          maxLength={500}
          placeholder="What's the coaching update?"
          onChange={(e) => setMessage(e.target.value)}
          disabled={submitting}
        />

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Posting…' : 'Post Feed'}
        </button>
      </form>
    </>
  );
}
