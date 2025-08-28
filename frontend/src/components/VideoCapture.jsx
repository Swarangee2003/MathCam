import { useEffect, useRef, useState } from "react";

export default function VideoCapture({ onCapture, disabled }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);

  useEffect(() => {
    let stream;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      } catch (err) {
        console.error("Camera error:", err);
      }
    })();
    return () => stream && stream.getTracks().forEach((t) => t.stop());
  }, []);

  // 🖊️ Start drawing
  function startDraw(e) {
    setDrawing(true);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
  }

  // 🎨 Draw path
  function draw(e) {
    if (!drawing) return;
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    ctx.strokeStyle = "#ef4444"; // Tailwind red-500
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 🛑 Stop drawing
  function stopDraw() {
    setDrawing(false);
  }

  // 📸 Capture screenshot
  function capture() {
    const v = videoRef.current;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");

    c.width = v.videoWidth;
    c.height = v.videoHeight;

    ctx.drawImage(v, 0, 0, c.width, c.height); // Video frame
    ctx.drawImage(canvasRef.current, 0, 0, c.width, c.height); // Overlay

    c.toBlob((blob) => {
      const file = new File([blob], "capture.png", { type: "image/png" });
      onCapture(file);
    }, "image/png");
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Container for video + canvas */}
      <div className="relative w-[400px] h-[300px] rounded-xl overflow-hidden shadow-lg border border-gray-300">
        {/* Video feed */}
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Drawing canvas overlay */}
        <canvas
          ref={canvasRef}
          width={400}
          height={300}
          className="absolute inset-0 cursor-crosshair"
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
        />
      </div>

      {/* Capture button */}
      <button
        onClick={capture}
        disabled={disabled}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700 disabled:opacity-50"
      >
        Capture
      </button>
    </div>
  );
}
