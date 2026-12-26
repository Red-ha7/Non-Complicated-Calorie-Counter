import { useEffect, useRef, useState } from "react";
import { BarcodeDetector } from "barcode-detector/ponyfill";
import { CameraOff } from "lucide-react";
import "../lib/scannerWasm";
import { isValidBarcode } from "../lib/barcode";
import { t, type TKey } from "../i18n";

type Props = {
  /** Called once with the digits of the first valid product barcode seen. */
  onDetect: (code: string) => void;
  /** Pauses scanning (e.g. while a lookup is running). */
  paused?: boolean;
  /** A code that just failed, so the camera doesn't read it again straight away. */
  skip?: string;
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"] as const;

function explain(e: unknown): TKey {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") {
    return "Camera access is blocked. Allow it in your browser settings, or type the number below.";
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return "No camera found. Type the number below instead.";
  }
  return "Couldn't start the camera. Type the number below instead.";
}

/** Live camera barcode reader. Always switches the camera off when it unmounts. */
export function Scanner({ onDetect, paused = false, skip = "" }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const done = useRef(false);
  const pausedRef = useRef(paused);
  const onDetectRef = useRef(onDetect);
  const skipRef = useRef(skip);
  skipRef.current = skip;
  const [error, setError] = useState<TKey | "">("");
  const [ready, setReady] = useState(false);
  pausedRef.current = paused;
  onDetectRef.current = onDetect;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | undefined;
    let cancelled = false;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("The camera needs a secure (https) connection. Type the number below instead.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          // Without a size, many phones hand over a soft picture where thin bars blur together.
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        // Keep refocusing where the phone allows it; others ignore this.
        const track = stream.getVideoTracks()[0];
        const caps = track.getCapabilities?.() as { focusMode?: string[] } | undefined;
        if (caps?.focusMode?.includes("continuous")) {
          await track
            .applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] })
            .catch(() => undefined);
        }
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        setReady(true);

        const detector = new BarcodeDetector({ formats: [...FORMATS] });
        let last = ""; // a code must be read the same way twice before it counts
        timer = window.setInterval(async () => {
          if (done.current || pausedRef.current || el.readyState < 2) return;
          try {
            const hits = await detector.detect(el);
            const code = hits.map((h) => h.rawValue).find((v) => isValidBarcode(v) && v !== skipRef.current);
            const confirmed = code === last;
            if (code) last = code;
            if (code && confirmed && !done.current) {
              done.current = true;
              navigator.vibrate?.(60);
              onDetectRef.current(code);
            }
          } catch {
            // A single bad frame is fine; keep scanning.
          }
        }, 200);
      } catch (e) {
        if (!cancelled) setError(explain(e));
      }
    })();

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  if (error) {
    return (
      <div className="scanner scanner-off" role="alert">
        <CameraOff size={28} />
        <p>{t(error)}</p>
      </div>
    );
  }

  return (
    <div className="scanner">
      <video ref={video} playsInline muted aria-label={t("Camera view for scanning a barcode")} />
      <div className="scan-frame" aria-hidden />
      <p className="scan-hint" role="status">
        {paused ? t("Looking it up…") : ready ? t("Point at the barcode") : t("Starting camera…")}
      </p>
    </div>
  );
}
