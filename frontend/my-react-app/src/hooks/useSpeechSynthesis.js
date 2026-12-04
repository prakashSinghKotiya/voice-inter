import { useCallback, useEffect, useRef, useState } from "react";

export function useSpeechSynthesis() {
  const isSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  const [isSpeaking, setIsSpeaking] = useState(false);
  const speechIdRef = useRef(0);
  const watchdogRef = useRef(null);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current) {
      clearInterval(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    speechIdRef.current += 1;
    clearWatchdog();
    if (isSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [isSupported, clearWatchdog]);

  const speak = useCallback(
    (text, onDone) => {
      speechIdRef.current += 1;
      const currentId = speechIdRef.current;
      clearWatchdog();

      if (isSupported) {
        window.speechSynthesis.cancel();
      }

      if (!isSupported || !text || !text.trim()) {
        setIsSpeaking(false);
        onDone?.();
        return;
      }

      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = 1;

      const finish = () => {
        if (speechIdRef.current !== currentId) return;
        clearWatchdog();
        setIsSpeaking(false);
        onDone?.();
      };

      utterance.onend = finish;
      utterance.onerror = finish;

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);

      // Guard against Chrome occasionally failing to fire utterance.onend.
      const startedAt = Date.now();
      watchdogRef.current = setInterval(() => {
        if (speechIdRef.current !== currentId) {
          clearWatchdog();
          return;
        }
        if (
          Date.now() - startedAt > 1200 &&
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          finish();
        }
      }, 500);
    },
    [isSupported, clearWatchdog]
  );

  useEffect(() => {
    return () => {
      speechIdRef.current += 1;
      clearWatchdog();
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported, clearWatchdog]);

  return {
    isSupported,
    isSpeaking,
    speak,
    cancel,
  };
}
