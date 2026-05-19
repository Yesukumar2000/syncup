'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFeed } from './api';
import { getSocket } from './socket';
import type { Feed } from './types';

type Status = 'idle' | 'loading' | 'ready' | 'error';
type ConnState = 'connecting' | 'online' | 'offline';

export function useFeed() {
  const [items, setItems] = useState<Feed[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState<string | null>(null);
  const [conn, setConn] = useState<ConnState>('connecting');

  // Track seen ids to prevent duplicate inserts when the same event
  // fires twice (StrictMode double-mount, reconnect, etc.)
  const seenIds = useRef<Set<string>>(new Set());

  const load = useCallback(async (signal?: AbortSignal) => {
    setStatus('loading');
    setError(null);
    try {
      const data = await fetchFeed(signal);
      seenIds.current = new Set(data.items.map((i) => i._id));
      setItems(data.items);
      setStatus('ready');
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setError(err?.message || 'Failed to load feed');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConn('online');
      // On reconnect, re-sync to catch any events missed while offline.
      load();
    };
    const onDisconnect = () => setConn('offline');
    const onConnectError = () => setConn('offline');

    const onNewFeed = (feed: Feed) => {
      if (!feed || !feed._id) return;
      if (seenIds.current.has(feed._id)) return;
      seenIds.current.add(feed._id);
      setItems((prev) => [feed, ...prev]);
    };

    const onUpdatedFeed = (feed: Feed) => {
      if (!feed || !feed._id) return;
      setItems((prev) => prev.map((item) => (item._id === feed._id ? feed : item)));
    };

    const onDeletedFeed = (payload: { _id: string }) => {
      if (!payload || !payload._id) return;
      seenIds.current.delete(payload._id);
      setItems((prev) => prev.filter((item) => item._id !== payload._id));
    };

    if (socket.connected) setConn('online');

    // Use .off before .on to be safe against StrictMode double-registration.
    socket.off('connect', onConnect).on('connect', onConnect);
    socket.off('disconnect', onDisconnect).on('disconnect', onDisconnect);
    socket.off('connect_error', onConnectError).on('connect_error', onConnectError);
    socket.off('feed:new', onNewFeed).on('feed:new', onNewFeed);
    socket.off('feed:updated', onUpdatedFeed).on('feed:updated', onUpdatedFeed);
    socket.off('feed:deleted', onDeletedFeed).on('feed:deleted', onDeletedFeed);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('feed:new', onNewFeed);
      socket.off('feed:updated', onUpdatedFeed);
      socket.off('feed:deleted', onDeletedFeed);
    };
  }, [load]);

  return { items, status, error, conn, refresh: () => load() };
}
