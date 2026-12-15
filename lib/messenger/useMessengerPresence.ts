"use client";

import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

type PresenceListener = (onlineIds: Set<string>) => void;

const listeners = new Set<PresenceListener>();
let activeUserId: string | null = null;
let activeChannel: RealtimeChannel | null = null;
let currentOnlineIds = new Set<string>();
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let teardownTimer: ReturnType<typeof setTimeout> | null = null;

function notifyListeners() {
  const snapshot = new Set(currentOnlineIds);
  listeners.forEach((fn) => fn(snapshot));
}

function pingPresence() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    return;
  }
  fetch("/api/messenger/presence", {
    method: "POST",
    keepalive: true,
  }).catch(() => {});
}

function handleVisibilityChange() {
  if (document.visibilityState === "visible") {
    pingPresence();
  } else if (typeof navigator !== "undefined" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/messenger/presence");
  }
}

function handlePageHide() {
  if (typeof navigator !== "undefined" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/messenger/presence");
  }
}

function startPresence(userId: string) {
  if (teardownTimer) {
    clearTimeout(teardownTimer);
    teardownTimer = null;
  }

  if (activeChannel && activeUserId === userId) {
    return;
  }

  stopPresenceImmediate();
  activeUserId = userId;

  const supabase = createClient();

  pingPresence();
  heartbeatTimer = setInterval(pingPresence, 40_000);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  window.addEventListener("pagehide", handlePageHide);

  const channel = supabase.channel(`messenger:presence`, {
    config: {
      presence: {
        key: userId,
      },
    },
  });

  const syncPresence = () => {
    const state = channel.presenceState();
    currentOnlineIds = new Set(Object.keys(state));
    notifyListeners();
  };

  // Only attach callbacks if channel is not already joined/joining
  if (channel.state === "closed" || channel.state === "errored") {
    channel
      .on("presence", { event: "sync" }, syncPresence)
      .on("presence", { event: "join" }, syncPresence)
      .on("presence", { event: "leave" }, syncPresence)
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({
            user_id: userId,
            online_at: new Date().toISOString(),
          });
        }
      });
  } else {
    syncPresence();
  }

  activeChannel = channel;
}

function stopPresenceImmediate() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (typeof document !== "undefined") {
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  }
  if (typeof window !== "undefined") {
    window.removeEventListener("pagehide", handlePageHide);
  }
  if (activeChannel) {
    const supabase = createClient();
    supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
  activeUserId = null;
  currentOnlineIds = new Set();
}

export function useMessengerPresence(userId: string | undefined) {
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(
    () => new Set(currentOnlineIds)
  );

  useEffect(() => {
    if (!userId) return;

    const listener: PresenceListener = (ids) => {
      setOnlineUserIds(ids);
    };
    listeners.add(listener);
    startPresence(userId);

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        // Delay teardown slightly so React Strict Mode remounts reuse the channel cleanly
        teardownTimer = setTimeout(() => {
          if (listeners.size === 0) {
            stopPresenceImmediate();
          }
        }, 500);
      }
    };
  }, [userId]);

  return onlineUserIds;
}
