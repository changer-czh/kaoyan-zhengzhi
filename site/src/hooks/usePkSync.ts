import { useCallback, useEffect, useRef, useState } from 'react';
import type { PkConfig, PkRoomState } from '../data/pk';
import {
  ackNudges,
  fetchRoomState,
  isSupabaseConfigured,
  sendNudge,
  syncMemberToRoom,
} from '../lib/supabase';
import { buildSyncPayload, getLocalDateKey, type StudyState } from '../store/useStudyStore';

export function usePkSync(state: StudyState) {
  const [room, setRoom] = useState<PkRoomState | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const cfg = state.pkConfig;

  const syncNow = useCallback(async (overrideCfg?: PkConfig) => {
    const activeCfg = overrideCfg ?? stateRef.current.pkConfig;
    if (!activeCfg) {
      setRoom(null);
      return null;
    }
    if (!isSupabaseConfigured()) {
      setError('云同步尚未配置完成');
      return null;
    }
    setSyncing(true);
    setError(null);
    try {
      const payload = buildSyncPayload(stateRef.current);
      const nextRoom = await syncMemberToRoom({
        roomCode: activeCfg.roomCode,
        seat: activeCfg.seat,
        nickname: activeCfg.nickname,
        badge: activeCfg.badge,
        ...payload,
      });
      setRoom(nextRoom);
      setLastSyncedAt(Date.now());
      return nextRoom;
    } catch (err) {
      const message = err instanceof Error ? err.message : '网络不太稳定，稍后再试';
      setError(message);
      return null;
    } finally {
      setSyncing(false);
    }
  }, []);

  const refreshRoom = useCallback(async () => {
    const activeCfg = stateRef.current.pkConfig;
    if (!activeCfg || !isSupabaseConfigured()) return null;
    setSyncing(true);
    setError(null);
    try {
      const nextRoom = await fetchRoomState(activeCfg.roomCode, activeCfg.seat);
      setRoom(nextRoom);
      setLastSyncedAt(Date.now());
      return nextRoom;
    } catch (err) {
      const message = err instanceof Error ? err.message : '刷新失败';
      setError(message);
      return null;
    } finally {
      setSyncing(false);
    }
  }, []);

  const nudgePartner = useCallback(async (message?: string) => {
    const activeCfg = stateRef.current.pkConfig;
    if (!activeCfg || !isSupabaseConfigured()) return false;
    setSyncing(true);
    setError(null);
    try {
      const nextRoom = await sendNudge(
        activeCfg.roomCode,
        activeCfg.seat,
        activeCfg.nickname,
        getLocalDateKey(),
        message ?? '今天还没开卷哦，一起来刷两题吧～'
      );
      setRoom(nextRoom);
      setLastSyncedAt(Date.now());
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '提醒发送失败';
      setError(msg);
      return false;
    } finally {
      setSyncing(false);
    }
  }, []);

  const dismissNudges = useCallback(async () => {
    const activeCfg = stateRef.current.pkConfig;
    setRoom((prev) => (prev ? { ...prev, unread_nudges: [] } : prev));
    if (!activeCfg || !isSupabaseConfigured()) return;
    try {
      await ackNudges(activeCfg.roomCode, activeCfg.seat);
    } catch {
      // Ignore silently — will retry on next sync
    }
  }, []);

  // Clear local room cache when unbound
  useEffect(() => {
    if (!cfg) {
      setRoom(null);
      setError(null);
      setLastSyncedAt(null);
    }
  }, [cfg]);

  // Debounced auto-sync when local study progress or PK config changes
  const syncSignature = cfg
    ? `${cfg.roomCode}|${cfg.seat}|${cfg.nickname}|${cfg.badge}|${JSON.stringify(
        state.dailyActivity[getLocalDateKey()] ?? {}
      )}|${Object.keys(state.attempts).length}|${Object.keys(state.quizBestScores).join(',')}:${Object.values(
        state.quizBestScores
      ).join(',')}|${state.readLectures.length}`
    : '';

  const didInitialSyncRef = useRef<string>('');
  useEffect(() => {
    if (!cfg || !syncSignature) return;
    const isFirstForRoom = didInitialSyncRef.current !== `${cfg.roomCode}:${cfg.seat}`;
    if (isFirstForRoom) {
      didInitialSyncRef.current = `${cfg.roomCode}:${cfg.seat}`;
      void syncNow();
      return;
    }
    const timer = window.setTimeout(() => {
      void syncNow();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [cfg, syncSignature, syncNow]);

  // Refresh when app returns to foreground
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && stateRef.current.pkConfig) {
        void refreshRoom();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshRoom]);

  return {
    room,
    syncing,
    error,
    lastSyncedAt,
    syncNow,
    refreshRoom,
    nudgePartner,
    dismissNudges,
  };
}
