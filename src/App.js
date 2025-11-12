import { useState, useRef, useEffect } from "react";
import "./App.css";
// photoBooth
const FILTERS = ["none", "grayscale", "vintage", "warm", "cool", "sepia"];

export default function App() {
  // Steps: 0 home, 1 frame, 2 filter (live preview), 3 per-shot countdown, 6 result, 7 done
  const [step, setStep] = useState(0);
  const [selectedFrame, setSelectedFrame] = useState(null); // 'strip-4' | 'strip-3' | 'strip-2' | 'single'
  const [selectedFilter, setSelectedFilter] = useState("none");
  const [countdown, setCountdown] = useState(3);
  const [shotIndex, setShotIndex] = useState(0); // 0-based
  const [finalImage, setFinalImage] = useState(null);
  const [stream, setStream] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // how many photos needed for the chosen frame
  const shotsNeeded =
    selectedFrame === "strip-4" ? 4 :
    selectedFrame === "strip-3" ? 3 :
    selectedFrame === "strip-2" ? 2 : 1;

  // Start/stop camera tied to steps
  useEffect(() => {
    if (step === 2 && !stream) startCamera();
    return () => {
      // cleanup on unmount or when step leaves camera area
      if (stream && (step !== 2 && step !== 3)) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Re-attach stream any time step or stream changes (because the <video> changes between steps)
  useEffect(() => {
    if (videoRef.current && stream) {
      try {
        videoRef.current.srcObject = stream;
      } catch {
        // older fallback (rare)
        videoRef.current.src = URL.createObjectURL(stream);
      }
    }
  }, [stream, step]);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      alert("Camera not supported on this browser/device.");
      return;
    }
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      setStream(mediaStream);
    } catch (err) {
      console.error("getUserMedia error:", err);
      alert("Please allow camera permission in your browser settings.");
    }
  };

  const handleStart = () => setStep(1);
  const handleFrameSelect = (f) => setSelectedFrame(f);
  const handleContinueFromFrame = () => { if (selectedFrame) setStep(2); };
  const handleFilterSelect = (f) => setSelectedFilter(f);

  const handleContinueFromFilter = async () => {
    // move to per-shot countdown flow
    setFinalImage(null);
    setShotIndex(0);
    setStep(3);
    // run the multi-shot sequence
    await runMultiShotSequence();
  };

  // Runs countdown -> capture for each shot
  const runMultiShotSequence = async () => {
    const photos = [];
    for (let i = 0; i < shotsNeeded; i++) {
      setShotIndex(i);
      // countdown per shot
      await runCountdown();
      // capture after countdown hits 0
      const shot = await captureOne();
      if (shot) photos.push(shot);
      // small pause between shots so user can pose
      if (i < shotsNeeded - 1) await wait(500);
    }
    // Compose final once all shots are taken
    const final = await composeStrip(photos);
    setFinalImage(final);
    setStep(6);
  };

  const wait = (ms) => new Promise((res) => setTimeout(res, ms));

  const runCountdown = async () => {
    return new Promise((resolve) => {
      setCountdown(3);
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            resolve();
            return 0;
          }
          if (navigator.vibrate) navigator.vibrate(30);
          return prev - 1;
        });
      }, 1000);
    });
  };

  const waitForVideoReady = async (video) => {
    if (video.readyState >= 2 && video.videoWidth > 0) return;
    await new Promise((resolve) => {
      const onReady = () => {
        if (video.videoWidth > 0) {
          video.removeEventListener("loadedmetadata", onReady);
          video.removeEventListener("loadeddata", onReady);
          resolve();
        }
      };
      video.addEventListener("loadedmetadata", onReady);
      video.addEventListener("loadeddata", onReady);
    });
  };

  const applyFilter = (ctx, width, height) => {
    const imageData = ctx.getImageData(0, 0, width, height);
    const d = imageData.data;
    switch (selectedFilter) {
      case "grayscale":
        for (let i = 0; i < d.length; i += 4) {
          const avg = (d[i] + d[i + 1] + d[i + 2]) / 3;
          d[i] = d[i + 1] = d[i + 2] = avg;
        }
        break;
      case "vintage":
        for (let i = 0; i < d.length; i += 4) {
          d[i] = Math.min(255, d[i] * 1.1);
          d[i + 1] = Math.min(255, d[i + 1] * 0.95);
          d[i + 2] = Math.min(255, d[i + 2] * 0.8);
        }
        break;
      case "warm":
        for (let i = 0; i < d.length; i += 4) {
          d[i] = Math.min(255, d[i] * 1.2);
          d[i + 2] = Math.min(255, d[i + 2] * 0.9);
        }
        break;
      case "cool":
        for (let i = 0; i < d.length; i += 4) {
          d[i] = Math.min(255, d[i] * 0.9);
          d[i + 2] = Math.min(255, d[i + 2] * 1.2);
        }
        break;
      case "sepia":
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          d[i]     = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
          d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
          d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
        }
        break;
      default:
        break;
    }
    ctx.putImageData(imageData, 0, 0);
  };

  const captureOne = async () => {
    if (!videoRef.current || !canvasRef.current) return null;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    await waitForVideoReady(video);

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    ctx.drawImage(video, 0, 0);
    applyFilter(ctx, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  };

  const loadImage = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = src;
    });

  const composeStrip = async (photos) => {
    const final = document.createElement("canvas");
    const ctx = final.getContext("2d");
    if (!ctx || photos.length === 0) return null;

    if (selectedFrame === "single") {
      final.width = 800;
      final.height = 800;
      const img = await loadImage(photos[0]);
      ctx.drawImage(img, 0, 0, final.width, final.height);
    } else {
      // White photobooth strip with padding + rounded corners per photo
      final.width = 400;
      final.height = 1200;
      const PADDING = 20, GUTTER = 16;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, final.width, final.height);

      const innerW = final.width - PADDING * 2;
      const innerH = final.height - PADDING * 2;
      const slots = photos.length;
      const photoH = Math.floor((innerH - GUTTER * (slots - 1)) / slots);

      ctx.save();
      for (let i = 0; i < photos.length; i++) {
        const img = await loadImage(photos[i]);
        const x = PADDING;
        const y = PADDING + i * (photoH + GUTTER);

        // cover fit crop
        const arImg = img.width / img.height;
        const arSlot = innerW / photoH;
        let sx = 0, sy = 0, sw = img.width, sh = img.height;
        if (arImg > arSlot) { sw = sh * arSlot; sx = (img.width - sw) / 2; }
        else { sh = sw / arSlot; sy = (img.height - sh) / 2; }

        const r = 12;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + innerW, y, x + innerW, y + r, r);
        ctx.arcTo(x + innerW, y + photoH, x + innerW - r, y + photoH, r);
        ctx.arcTo(x, y + photoH, x, y + photoH - r, r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
        ctx.clip();

        ctx.drawImage(img, sx, sy, sw, sh, x, y, innerW, photoH);
        ctx.restore(); ctx.save();
      }
      ctx.restore();

      // Optional small caption
      ctx.fillStyle = "#111";
      ctx.font = "bold 16px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Jen’s PhotoBooth — ${new Date().toISOString().slice(0,10)}`, final.width/2, final.height - 8);
    }
    return final.toDataURL("image/png");
  };

  const handleDownload = () => {
    if (!finalImage) return;
    const link = document.createElement("a");
    link.download = `photobooth-${Date.now()}.png`;
    link.href = finalImage;
    link.click();
    setStep(7);
  };

  const handleRestart = () => {
    setStep(0);
    setSelectedFrame(null);
    setSelectedFilter("none");
    setFinalImage(null);
    if (stream) { stream.getTracks().forEach((t) => t.stop()); setStream(null); }
  };

  const filterStyle = {
    filter:
      selectedFilter === "grayscale" ? "grayscale(100%)" :
      selectedFilter === "sepia" ? "sepia(100%)" :
      selectedFilter === "vintage" ? "sepia(50%) contrast(110%)" :
      selectedFilter === "warm" ? "saturate(120%) hue-rotate(-10deg)" :
      selectedFilter === "cool" ? "saturate(120%) hue-rotate(10deg)" :
      "none",
  };

  return (
    <div className="min-h-screen bg-photobooth-red flex flex-col items-center justify-start p-4 md:p-8">
      <h1 className="font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white text-center mt-8 md:mt-12 mb-8 md:mb-12">
        Jen&apos;s PhotoBooth
      </h1>

      <div className="w-full max-w-7xl flex-1 flex flex-col items-center justify-center">
        {step === 0 && (
          <div className="text-center px-4">
            <h2 className="font-irish-grover text-3xl md:text-5xl lg:text-6xl text-white mb-12 md:mb-20 leading-tight max-w-5xl">
              Welcome to Jen&apos;s PhotoBooth!<br />
              You can take vintage photos here or upload them!<br />
              HEE HEE!!!
            </h2>
            <button
              onClick={handleStart}
              className="font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white hover:scale-105 transition-transform cursor-pointer"
            >
              Start
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="w-full text-center px-4">
            <h2 className="font-irish-grover text-2xl md:text-3xl lg:text-4xl text-white mb-8 md:mb-12 text-left">
              Step 1&nbsp;&nbsp;Select a Frame you want
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 mb-12 md:mb-16 max-w-6xl mx-auto">
              {[
                ["strip-4","https://api.builder.io/api/v1/image/assets/TEMP/10c945f0efe7750713e06a4be678cc4e8abecf54?width=210","4 photo strip","aspect-[21/113]"],
                ["strip-3","https://api.builder.io/api/v1/image/assets/TEMP/4ea2222867378b7f5f32584ec8988e91e1931dba?width=210","3 photo strip","aspect-[105/422]"],
                ["strip-2","https://api.builder.io/api/v1/image/assets/TEMP/3496f5a293cc32a9a466f86bcc9226854bb501ff?width=304","2 photo strip","aspect-[76/197]"],
                ["single","https://api.builder.io/api/v1/image/assets/TEMP/6e4645c3e8d55d3a07e959964824656aef43c4d6?width=636","Single photo","aspect-[318/409]"],
              ].map(([key, src, alt, aspect]) => (
                <button
                  key={key}
                  onClick={() => handleFrameSelect(key)}
                  className={`transition-all ${selectedFrame === key ? "ring-4 ring-white scale-105" : "hover:scale-105"}`}
                >
                  <img src={src} alt={alt} className={`w-full h-auto ${aspect} object-cover`} />
                </button>
              ))}
            </div>
            <button
              onClick={handleContinueFromFrame}
              disabled={!selectedFrame}
              className={`font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white transition-all ${
                selectedFrame ? "hover:scale-105 cursor-pointer" : "opacity-50 cursor-not-allowed"
              }`}
            >
              Continue
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="w-full text-center px-4">
            <h2 className="font-irish-grover text-2xl md:text-3xl lg:text-4xl text-white mb-8 md:mb-12 text-left">
              Step 2&nbsp;&nbsp;Select a filter you want
            </h2>
            <div className="flex flex-col md:flex-row gap-8 items-center justify-center mb-12 md:mb-16 max-w-6xl mx-auto">
              <div className="relative bg-black w-full md:w-[65%] aspect-video flex items-center justify-center overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={filterStyle}
                />
              </div>
              <div className="flex md:flex-col gap-3 md:gap-4 flex-wrap justify-center">
                {FILTERS.map((f) => (
                  <button
                    key={f}
                    onClick={() => handleFilterSelect(f)}
                    className={`font-irish-grover text-xl md:text-2xl lg:text-4xl text-white transition-all ${
                      selectedFilter === f ? "scale-110 underline" : "hover:scale-105"
                    }`}
                  >
                    {f === "grayscale" ? "GrayScale" : f.charAt(0).toUpperCase() + f.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={handleContinueFromFilter}
              className="font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white hover:scale-105 transition-transform cursor-pointer"
            >
              Continue
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="w-full text-center px-4">
            <div className="relative bg-black w-full max-w-4xl mx-auto aspect-video flex items-center justify-center mb-4">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover opacity-30"
              />
              <div className="font-irish-grover text-[128px] md:text-[192px] text-white z-10">
                {countdown}
              </div>
            </div>
            <div className="text-white font-irish-grover text-2xl">
              Shot {Math.min(shotIndex + 1, shotsNeeded)} / {shotsNeeded}
            </div>
          </div>
        )}

        {step === 6 && finalImage && (
          <div className="text-center px-4">
            <div className="mb-8 md:mb-12 flex justify-center">
              <img
                src={finalImage}
                alt="Your photobooth strip"
                className="max-w-full h-auto max-h-[70vh] object-contain shadow-2xl bg-white"
              />
            </div>
            <button
              onClick={handleDownload}
              className="font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white hover:scale-105 transition-transform cursor-pointer"
            >
              Download
            </button>
          </div>
        )}

        {step === 7 && (
          <div className="text-center px-4">
            <h2 className="font-irish-grover text-3xl md:text-5xl lg:text-6xl text-white mb-12 md:mb-16 leading-tight max-w-5xl">
              Download Successfully!<br />
              Thanks for visiting Jen&apos;s PhotoBooth!<br />
              Look forward to see you again &lt;3
            </h2>
            <button
              onClick={handleRestart}
              className="font-irish-grover text-4xl md:text-5xl lg:text-6xl text-white hover:scale-105 transition-transform cursor-pointer"
            >
              Start Again
            </button>
          </div>
        )}
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
