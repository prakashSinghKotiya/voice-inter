import { useCallback, useEffect, useRef, useState } from "react";

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function joinParts(a, b) {
  const cleanA = (a || "").trim();
  const cleanB = (b || "").trim();
  if (!cleanA) return cleanB;
  if (!cleanB) return cleanA;
  return `${cleanA} ${cleanB}`;
}

function mapRecognitionError(code) {
  if (code === "not-allowed" || code === "service-not-allowed") {
    return {
      code,
      type: "permission",
      message:
        "Microphone access is blocked. Click the lock or site-settings icon in your browser's address bar, allow Microphone permission, and try again — or type your answer below.",
    };
  }
  if (code === "audio-capture") {
    return {
      code,
      type: "no-mic",
      message:
        "No microphone was found. Please connect a microphone or check your audio settings — you can still type your answer below.",
    };
  }
  if (code === "network") {
    return {
      code,
      type: "stt",
      message:
        "Speech recognition network error. Chrome/Edge needs an internet connection for voice transcription (or you can type your answer below). Your captured transcript has been kept.",
    };
  }
  if (code === "no-speech") {
    return {
      code,
      type: "stt",
      message: "No speech was detected. Please check your microphone and try again.",
    };
  }
  return {
    code: code || "unknown",
    type: "stt",
    message: `Speech recognition stopped (${code || "unknown error"}). Your captured transcript has been kept.`,
  };
}

export function useSpeechRecognition({ onCommit } = {}) {
  const SpeechRecognitionCtor = getSpeechRecognitionCtor();
  const isSupported = Boolean(SpeechRecognitionCtor);

  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const shouldListenRef = useRef(false);
  const skipCommitRef = useRef(false);
  const sessionFinalRef = useRef("");
  const sessionInterimRef = useRef("");
  const startTimeRef = useRef(0);
  const quickRestartsRef = useRef(0);
  const startCycleRef = useRef(null);
  const onCommitRef = useRef(onCommit);

  useEffect(() => {
    onCommitRef.current = onCommit;
  }, [onCommit]);

  const flushSessionTranscript = useCallback(() => {
    const combined = joinParts(sessionFinalRef.current, sessionInterimRef.current);
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    setLiveTranscript("");
    if (!skipCommitRef.current && combined) {
      onCommitRef.current?.(combined);
    }
  }, []);

  const startCycle = useCallback(() => {
    if (!SpeechRecognitionCtor || recognitionRef.current) return false;

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang =
      typeof navigator !== "undefined" && navigator.language?.startsWith("en")
        ? navigator.language
        : "en-US";

    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    startTimeRef.current = Date.now();

    recognition.onstart = () => {
      setIsListening(true);
    };

    // Rebuild the full result list for this cycle so no interim or final words are skipped or duplicated.
    recognition.onresult = (event) => {
      quickRestartsRef.current = 0;
      let finalPart = "";
      let interimPart = "";

      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result[0]?.transcript || "";
        if (result.isFinal) {
          finalPart = joinParts(finalPart, text);
        } else {
          interimPart = joinParts(interimPart, text);
        }
      }

      sessionFinalRef.current = finalPart;
      sessionInterimRef.current = interimPart;
      setLiveTranscript(joinParts(finalPart, interimPart));
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted" && !shouldListenRef.current) {
        return;
      }
      // Let onend auto-restart smoothly when the user pauses to think.
      if (event.error === "no-speech" && shouldListenRef.current) {
        return;
      }
      shouldListenRef.current = false;
      setError(mapRecognitionError(event.error));
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      flushSessionTranscript();

      if (shouldListenRef.current) {
        const elapsed = Date.now() - startTimeRef.current;
        quickRestartsRef.current = elapsed < 400 ? quickRestartsRef.current + 1 : 0;

        if (quickRestartsRef.current <= 3) {
          const restarted = startCycleRef.current?.();
          if (restarted) return;
        } else {
          shouldListenRef.current = false;
          setError(mapRecognitionError("no-speech"));
        }
      }

      skipCommitRef.current = false;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      recognitionRef.current = null;
      shouldListenRef.current = false;
      setIsListening(false);
      setError(mapRecognitionError("start-failed"));
      return false;
    }
  }, [SpeechRecognitionCtor, flushSessionTranscript]);

  useEffect(() => {
    startCycleRef.current = startCycle;
  }, [startCycle]);

  const start = useCallback(() => {
    if (!SpeechRecognitionCtor || recognitionRef.current) return false;
    shouldListenRef.current = true;
    skipCommitRef.current = false;
    quickRestartsRef.current = 0;
    setError(null);
    setLiveTranscript("");
    return startCycle();
  }, [SpeechRecognitionCtor, startCycle]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    skipCommitRef.current = false;
    if (!recognitionRef.current) {
      flushSessionTranscript();
      setIsListening(false);
      return;
    }
    try {
      recognitionRef.current.stop();
    } catch {
      flushSessionTranscript();
      setIsListening(false);
    }
  }, [flushSessionTranscript]);

  const abort = useCallback(() => {
    shouldListenRef.current = false;
    skipCommitRef.current = true;
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    setLiveTranscript("");
    try {
      recognitionRef.current?.abort();
    } catch {
      setIsListening(false);
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;
      skipCommitRef.current = true;
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  return {
    isSupported,
    isListening,
    liveTranscript,
    error,
    start,
    stop,
    abort,
    clearError,
  };
}
