import { useEffect, useRef, useState } from "react";
import { Flashlight, ImageUp, SwitchCamera } from "lucide-react";
import { readQr, Upi } from "../engine/upi";

export default function UpiScanner({
  onFound,
}: {
  onFound: (upi: Upi) => void;
}) {
  const handler = useRef(onFound);
  handler.current = onFound;
  const video = useRef<HTMLVideoElement>(null),
    track = useRef<MediaStreamTrack>(undefined),
    [facing, face] = useState("environment"),
    [torch, light] = useState<boolean>(),
    [cameras, count] = useState(1),
    [error, warn] = useState(""),
    [blocked, block] = useState(false),
    [attempt, retry] = useState(0);
  // Returns true once a payment QR has been accepted.
  const take = (text: string) => {
    const result = readQr(text);
    if (result.upi) handler.current(result.upi);
    else warn(result.error);
    return !!result.upi;
  };
  useEffect(() => {
    let stream: MediaStream | undefined,
      timer = 0,
      closed = false;
    block(false);
    light(undefined);
    async function start() {
      try {
        const [{ default: jsQR }, media] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing },
          }),
        ]);
        stream = media;
        const v = video.current;
        if (closed || !v) return media.getTracks().forEach((t) => t.stop());
        v.srcObject = media;
        await v.play();
        track.current = media.getVideoTracks()[0];
        const can = track.current.getCapabilities?.() as { torch?: boolean };
        if (can?.torch) light(false);
        const devices = await navigator.mediaDevices.enumerateDevices?.();
        count(devices?.filter((d) => d.kind === "videoinput").length || 1);
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        const scan = () => {
          if (closed) return;
          if (v.videoWidth) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const code = jsQR(
              ctx.getImageData(0, 0, canvas.width, canvas.height).data,
              canvas.width,
              canvas.height,
            );
            if (code?.data && take(code.data)) return;
          }
          timer = window.setTimeout(scan, 200);
        };
        scan();
      } catch {
        if (!closed) block(true);
      }
    }
    start();
    return () => {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, attempt]);
  async function toggleTorch() {
    try {
      await track.current?.applyConstraints({
        advanced: [{ torch: !torch } as MediaTrackConstraintSet],
      });
      light(!torch);
    } catch {
      warn("The flashlight could not be changed.");
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    warn("");
    try {
      const [{ default: jsQR }, image] = await Promise.all([
        import("jsqr"),
        createImageBitmap(file),
      ]);
      // Large photos are scaled down so decoding stays quick.
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height)),
        canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const code = jsQR(
        ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        canvas.width,
        canvas.height,
      );
      if (code?.data) take(code.data);
      else warn("No QR code found in that image.");
    } catch {
      warn("Could not read that image.");
    }
  }
  return (
    <section className="center">
      <b>Scan any UPI QR</b>
      <small>Paytm, PhonePe, Google Pay, BHIM and other UPI apps</small>
      <div className="viewfinder">
        <video
          ref={video}
          className="camera"
          aria-label="Camera preview"
          muted
          playsInline
        />
      </div>
      <p role="status">
        {blocked
          ? "Camera unavailable. Allow camera access and open this page over https or on localhost."
          : "Point the camera at a UPI QR code."}
      </p>
      {error && (
        <p className="safetyNote" role="alert">
          {error}
        </p>
      )}
      <div className="scanTools">
        {torch !== undefined && (
          <button aria-pressed={torch} onClick={toggleTorch}>
            <Flashlight size={18} /> Flashlight
          </button>
        )}
        {cameras > 1 && (
          <button
            onClick={() =>
              face(facing === "environment" ? "user" : "environment")
            }
          >
            <SwitchCamera size={18} /> Switch camera
          </button>
        )}
        {blocked && (
          <button onClick={() => retry((n) => n + 1)}>Try camera again</button>
        )}
        <label>
          <ImageUp size={18} /> Scan from gallery
          <input
            type="file"
            accept="image/*"
            aria-label="Upload a QR image"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </section>
  );
}
