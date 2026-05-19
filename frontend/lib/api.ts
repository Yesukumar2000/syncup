import type { Feed, FeedListResponse } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export async function fetchFeed(signal?: AbortSignal): Promise<FeedListResponse> {
  const res = await fetch(`${API_URL}/feed`, { signal, cache: 'no-store' });
  if (!res.ok) throw new Error(`GET /feed failed: ${res.status}`);
  return res.json();
}

export async function postFeed(input: { author: string; message: string }): Promise<Feed> {
  const res = await fetch(`${API_URL}/feed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `POST /feed failed: ${res.status}`);
  }
  return res.json();
}

export async function updateFeed(
  id: string,
  input: { author?: string; message?: string },
): Promise<Feed> {
  const res = await fetch(`${API_URL}/feed/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `PUT /feed/${id} failed: ${res.status}`);
  }
  return res.json();
}

export async function deleteFeed(id: string): Promise<void> {
  const res = await fetch(`${API_URL}/feed/${id}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 204) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `DELETE /feed/${id} failed: ${res.status}`);
  }
}
