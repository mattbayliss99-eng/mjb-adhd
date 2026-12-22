import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
  abort: () => void;
  start: () => void;
};
type Engine = new () => Recognition;
function engine() {
  if (typeof window === "undefined") return;
  const host = window as Window & { SpeechRecognition?: Engine; webkitSpeechRecognition?: Engine };
  return host.isSecureContext
    ? (host.SpeechRecognition ?? host.webkitSpeechRecognition)
    : undefined;
}

export function AlarmDictation({
  onText,
  onListening,
}: {
  onText: (value: string) => void;
  onListening: (value: boolean) => void;
}) {
  const active = useRef<Recognition | null>(null);
  const [note, setNote] = useState("");
  const [listening, setListening] = useState(false);
  const Engine = engine();

  useEffect(() => {
    function stop() {
      const rec = active.current;
      active.current = null;
      rec?.abort();
    }
    function whenHidden() {
      if (!document.hidden || !active.current) return;
      stop();
      setListening(false);
      onListening(false);
      setNote("Dictation cancelled.");
    }
    document.addEventListener("visibilitychange", whenHidden);
    return () => {
      document.removeEventListener("visibilitychange", whenHidden);
      stop();
    };
  }, [onListening]);

  function toggle() {
    if (!Engine) return;
    function finish(message: string) {
      active.current = null;
      setListening(false);
      onListening(false);
      setNote(message);
    }
    if (active.current) {
      const rec = active.current;
      finish("Dictation cancelled.");
      rec.abort();
      return;
    }
    const failed = "Couldn’t hear a reminder. Type it or use your keyboard mic.";
    try {
      const rec = new Engine();
      active.current = rec;
      rec.lang = "en-GB";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (event) => {
        if (active.current !== rec) return;
        const text = event.results[0]?.[0]?.transcript.trim();
        if (text) onText(text);
        finish(text ? "Check the name and time before saving." : failed);
      };
      rec.onerror = rec.onend = () => {
        if (active.current === rec) finish(failed);
      };
      setListening(true);
      onListening(true);
      setNote("Listening…");
      rec.start();
    } catch {
      finish(failed);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {Engine && (
        <button className="btn" type="button" aria-describedby="dictation-note" onClick={toggle}>
          {listening ? (
            <Square size={16} aria-hidden="true" />
          ) : (
            <Mic size={17} aria-hidden="true" />
          )}
          {listening ? "Cancel" : "Dictate"}
        </button>
      )}
      <p className="m-0 flex-1 basis-40 text-sm text-muted" id="dictation-note">
        {Engine
          ? "Your browser may send speech to its provider."
          : "Type or use your keyboard mic."}
      </p>
      <p className="m-0 w-full text-sm text-ink empty:hidden" role="status">
        {note}
      </p>
    </div>
  );
}
