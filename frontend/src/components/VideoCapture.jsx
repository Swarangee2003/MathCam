import { useEffect, useRef, useState } from "react";
import * as mpHands from "@mediapipe/hands";
import { Camera } from "@mediapipe/camera_utils";

export default function VideoCapture({ onCapture, disabled, writeMode }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  
  // Enhanced air writing state
  const lastPos = useRef(null);
  const smoothBuffer = useRef([]); // For position smoothing
  const [isPinching, setIsPinching] = useState(false);
  const pinchHistory = useRef([]); // For pinch smoothing
  const drawingPath = useRef([]); // Store current drawing path

  // --- setup webcam ---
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

  // Smooth position using moving average
  function smoothPosition(x, y) {
    const bufferSize = 4; // Increased buffer for smoother movement
    smoothBuffer.current.push({ x, y });
    
    if (smoothBuffer.current.length > bufferSize) {
      smoothBuffer.current.shift();
    }
    
    const avgX = smoothBuffer.current.reduce((sum, pos) => sum + pos.x, 0) / smoothBuffer.current.length;
    const avgY = smoothBuffer.current.reduce((sum, pos) => sum + pos.y, 0) / smoothBuffer.current.length;
    
    return { x: avgX, y: avgY };
  }

  // Smooth pinch detection to reduce false triggers
  function smoothPinchDetection(currentPinch) {
    const historySize = 3;
    pinchHistory.current.push(currentPinch);
    
    if (pinchHistory.current.length > historySize) {
      pinchHistory.current.shift();
    }
    
    // Require majority of recent frames to agree
    const pinchCount = pinchHistory.current.filter(p => p).length;
    return pinchCount >= Math.ceil(historySize / 2);
  }

  // Draw smooth curve through points
  function drawSmoothCurve(ctx, points) {
    if (points.length < 2) return;
    
    ctx.strokeStyle = "red";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = 0.9;
    
    ctx.beginPath();
    
    if (points.length === 2) {
      // Simple line for just 2 points
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
    } else {
      // Smooth curve for 3+ points using quadratic curves
      ctx.moveTo(points[0].x, points[0].y);
      
      for (let i = 1; i < points.length - 1; i++) {
        const currentPoint = points[i];
        const nextPoint = points[i + 1];
        
        // Create control point between current and next
        const controlX = (currentPoint.x + nextPoint.x) / 2;
        const controlY = (currentPoint.y + nextPoint.y) / 2;
        
        ctx.quadraticCurveTo(currentPoint.x, currentPoint.y, controlX, controlY);
      }
      
      // Draw to the last point
      const lastPoint = points[points.length - 1];
      ctx.lineTo(lastPoint.x, lastPoint.y);
    }
    
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  }

  // --- Air Writing mode (Mediapipe Hands) ---
  useEffect(() => {
    if (writeMode !== "air") return;

    const hands = new mpHands.Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7, // Slightly lower for better tracking
      minTrackingConfidence: 0.6,  // Lower for continuous tracking
    });

    hands.onResults((results) => {
      if (!canvasRef.current) return;
      const ctx = canvasRef.current.getContext("2d");

      if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
        const landmarks = results.multiHandLandmarks[0];
        const indexTip = landmarks[8]; // Index finger tip
        const thumbTip = landmarks[4];  // Thumb tip
        
        // Calculate distance between thumb and index finger
        const pinchDistance = Math.sqrt(
          Math.pow(indexTip.x - thumbTip.x, 2) + 
          Math.pow(indexTip.y - thumbTip.y, 2)
        );
        
        // More sensitive pinch detection with hysteresis
        const currentPinching = pinchDistance < 0.08; // Increased threshold
        const smoothedPinching = smoothPinchDetection(currentPinching);
        
        // Convert to canvas coordinates - FLIP X for mirror effect
        const rawX = (1 - indexTip.x) * canvasRef.current.width;
        const rawY = indexTip.y * canvasRef.current.height;
        
        // Apply position smoothing
        const smoothedPos = smoothPosition(rawX, rawY);
        
        if (smoothedPinching !== isPinching) {
          setIsPinching(smoothedPinching);
          
          if (smoothedPinching) {
            // Start new drawing path
            drawingPath.current = [smoothedPos];
          } else {
            // Finish current path
            if (drawingPath.current.length > 1) {
              drawSmoothCurve(ctx, drawingPath.current);
            }
            drawingPath.current = [];
            smoothBuffer.current = []; // Reset smoothing buffer
          }
        }
        
        if (smoothedPinching) {
          // Add point to current path
          if (lastPos.current) {
            const distance = Math.sqrt(
              Math.pow(smoothedPos.x - lastPos.current.x, 2) + 
              Math.pow(smoothedPos.y - lastPos.current.y, 2)
            );
            
            // Much more permissive distance check
            if (distance > 2 && distance < 150) { // Increased max distance
              drawingPath.current.push(smoothedPos);
              
              // Draw incremental smooth curve for real-time feedback
              if (drawingPath.current.length >= 3) {
                // Clear and redraw the entire current path for smoothness
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = canvasRef.current.width;
                tempCanvas.height = canvasRef.current.height;
                const tempCtx = tempCanvas.getContext('2d');
                
                // Copy current canvas
                tempCtx.drawImage(canvasRef.current, 0, 0);
                
                // Draw the smooth path
                drawSmoothCurve(tempCtx, drawingPath.current);
                
                // Copy back to main canvas
                ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                ctx.drawImage(tempCanvas, 0, 0);
              } else {
                // For first few points, draw simple lines
                ctx.strokeStyle = "red";
                ctx.lineWidth = 4;
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                
                ctx.beginPath();
                ctx.moveTo(lastPos.current.x, lastPos.current.y);
                ctx.lineTo(smoothedPos.x, smoothedPos.y);
                ctx.stroke();
              }
            }
          }
          
          lastPos.current = smoothedPos;
        } else {
          // Not pinching - stop drawing
          lastPos.current = null;
        }
      } else {
        // Hand lost - reset everything
        lastPos.current = null;
        setIsPinching(false);
        drawingPath.current = [];
        smoothBuffer.current = [];
        pinchHistory.current = [];
      }
    });

    const cam = new Camera(videoRef.current, {
      onFrame: async () => {
        await hands.send({ image: videoRef.current });
      },
      width: 600,
      height: 400,
    });
    cam.start();

    return () => {
      cam.stop();
      lastPos.current = null;
      setIsPinching(false);
      drawingPath.current = [];
      smoothBuffer.current = [];
      pinchHistory.current = [];
    };
  }, [writeMode]);

  // --- Canvas mouse drawing ---
  function startDraw(e) {
    if (writeMode !== "canvas") return;
    setDrawing(true);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
  }

  function draw(e) {
    if (!drawing || writeMode !== "canvas") return;
    const ctx = canvasRef.current.getContext("2d");
    ctx.lineTo(e.nativeEvent.offsetX, e.nativeEvent.offsetY);
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function stopDraw() {
    if (writeMode !== "canvas") return;
    setDrawing(false);
  }

  // Clear canvas
  function clearCanvas() {
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    // Reset all air writing state
    lastPos.current = null;
    drawingPath.current = [];
    smoothBuffer.current = [];
    pinchHistory.current = [];
  }

  // --- Capture screenshot ---
  function capture() {
    const v = videoRef.current;
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");

    c.width = v.videoWidth;
    c.height = v.videoHeight;

    // draw video + overlay canvas
    ctx.drawImage(v, 0, 0, c.width, c.height);
    ctx.drawImage(canvasRef.current, 0, 0, c.width, c.height);

    c.toBlob((blob) => {
      const file = new File([blob], "capture.png", { type: "image/png" });
      onCapture(file);
    }, "image/png");
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative w-[600px] h-[400px] rounded-xl overflow-hidden shadow-lg border border-gray-300">
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          style={{ transform: 'scaleX(-1)' }} // Mirror the video feed for natural interaction
        />

        <canvas
          ref={canvasRef}
          width={600}
          height={400}
          className="absolute inset-0 cursor-crosshair"
          onMouseDown={writeMode === "canvas" ? startDraw : undefined}
          onMouseMove={writeMode === "canvas" ? draw : undefined}
          onMouseUp={writeMode === "canvas" ? stopDraw : undefined}
          onMouseLeave={writeMode === "canvas" ? stopDraw : undefined}
        />
      </div>

      {writeMode === "air" && (
        <div className="flex flex-col items-center gap-2">
          <p className={`border-2 px-4 py-2 text-white rounded ${isPinching ? 'bg-green-600' : 'bg-red-600'}`}>
            ✋ Air writing: {isPinching ? '🟢 PINCHING - Drawing!' : '🔴 PINCH thumb + index to write'}
          </p>
          <p className="text-sm text-gray-400">
            Enhanced smoothing - Write naturally and fluidly!
          </p>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={capture}
          disabled={disabled}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg shadow hover:bg-blue-700 disabled:opacity-50"
        >
          📸 Capture
        </button>
        
        <button
          onClick={clearCanvas}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg shadow hover:bg-gray-700"
        >
          🗑️ Clear
        </button>
      </div>
    </div>
  );
}