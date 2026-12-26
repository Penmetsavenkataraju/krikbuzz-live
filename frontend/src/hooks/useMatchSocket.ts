"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE } from "../lib/api";
import { Ball } from "../lib/types";

export function useMatchSocket(matchId: string, initialBalls: Ball[] = [], enabled = true) {
  const [balls, setBalls] = useState<Ball[]>(initialBalls);
  const [connected, setConnected] = useState(false);
  const [chat, setChat] = useState<any[]>([]);
  const [inningsSummary, setInningsSummary] = useState<{ innings: number; summary: string[] } | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const lastSeqRef = useRef(initialBalls.at(-1)?.seq || 0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stoppedRef = useRef(false);
  const socketGenerationRef = useRef(0);
  useEffect(() => {
    if (!enabled) {
      stoppedRef.current = true;
      setConnected(false);
      return;
    }
    stoppedRef.current = false;
    const generation = ++socketGenerationRef.current;
    lastSeqRef.current = Math.max(lastSeqRef.current, initialBalls.at(-1)?.seq || 0);
    const wsUrl = API_BASE.replace(/^http/, "ws");
    let attempt = 0;
    const connect = () => {
      if (stoppedRef.current) return;
      const socket = new WebSocket(
        `${wsUrl}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeqRef.current}`
      );
      socketRef.current = socket;
      socket.onopen = () => {
        setConnected(true);
        attempt = 0;
      };
      socket.onclose = () => {
        if (socketGenerationRef.current !== generation) return;
        setConnected(false);
        if (stoppedRef.current) return;
        attempt++;
        reconnectTimerRef.current = setTimeout(connect, Math.min(1000 * attempt, 5000));
      };
      socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "ball") {
          lastSeqRef.current = Math.max(lastSeqRef.current, message.seq);
          setBalls((current) => {
            if (current.some((ball) => ball.seq === message.seq)) return current;
            return [...current, message].sort((a, b) => a.seq - b.seq).slice(-100);
          });
        } else if (message.type === "chat") {
          setChat((current) => [...current, message.message].slice(-100));
        } else if (message.type === "innings_summary") {
          setInningsSummary({ innings: message.innings, summary: message.summary });
        } else if (message.type === "commentary") {
          setBalls((current) =>
            current.map((ball) =>
              ball.seq === message.seq ? { ...ball, commentary: message.commentary } : ball
            )
          );
        }
      };
    };
    connect();
    return () => {
      stoppedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      socketRef.current?.close();
    };
  }, [matchId, initialBalls, enabled]);
  return { balls, chat, inningsSummary, connected };
}
