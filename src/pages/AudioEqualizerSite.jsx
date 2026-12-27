import { useCallback, useEffect, useRef, useState } from "react";
import AudioFluidCanvas from "../components/AudioFluidCanvas.jsx";
import DemoStage from "../components/DemoStage.jsx";

function stopMicrophone(audioGraphRef) {
  const graph = audioGraphRef.current;
  if (!graph?.microphone) return;
  graph.microphone.stream.getTracks().forEach((track) => track.stop());
  graph.microphone.source.disconnect();
  graph.gain?.disconnect();
  graph.microphone = null;
}

function average(values, start, end) {
  let total = 0;
  let count = 0;
  for (let index = start; index < end; index += 1) {
    total += values[index];
    count += 1;
  }
  return count ? total / count / 255 : 0;
}

function createAudioGraph() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("This browser does not support Web Audio analysis.");
  const context = new AudioContextClass();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.65;
  analyser.minDecibels = -90;
  analyser.maxDecibels = -10;
  const gain = context.createGain();
  gain.gain.value = 2.5;
  return { context, analyser, gain, microphone: null, fileSource: null };
}

function readBands(analyser, audioRef) {
  const values = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(values);
  const subBassEnd = Math.max(2, Math.floor(values.length * 0.025));
  const bassEnd = Math.max(subBassEnd + 1, Math.floor(values.length * 0.09));
  const midsEnd = Math.max(bassEnd + 1, Math.floor(values.length * 0.42));
  const trebleEnd = values.length;
  audioRef.current = {
    subBass: average(values, 0, subBassEnd),
    bass: average(values, 0, bassEnd),
    mids: average(values, bassEnd, midsEnd),
    highs: average(values, midsEnd, trebleEnd),
    treble: average(values, midsEnd, trebleEnd),
  };
}

export default function AudioEqualizerSite() {
  const [mode, setMode] = useState("synth");
  const [micPending, setMicPending] = useState(false);
  const [micError, setMicError] = useState("");
  const [bassReactivity, setBassReactivity] = useState(1.2);
  const [intensity, setIntensity] = useState(1);
  const [micSensitivity, setMicSensitivity] = useState(2.5);
  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [filePlaying, setFilePlaying] = useState(false);
  const [analysisVersion, setAnalysisVersion] = useState(0);
  const audioRef = useRef({ bass: 0, mids: 0, highs: 0 });
  const audioGraphRef = useRef(null);
  const audioElementRef = useRef(null);
  const fileInputRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    if (!audioFile) {
      setAudioUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(audioFile);
    setAudioUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [audioFile]);

  const selectMode = useCallback(async (nextMode) => {
    setMicError("");
    const graph = audioGraphRef.current;
    if (nextMode === "synth") {
      stopMicrophone(audioGraphRef);
      audioElementRef.current?.pause();
      setFilePlaying(false);
      audioRef.current = { bass: 0, mids: 0, highs: 0 };
      if (graph?.context.state === "running") {
        try {
          await graph.context.suspend();
        } catch (error) {
          setMicError(`Audio analysis could not pause: ${error?.message || "unknown audio error"}`);
        }
      }
      setMode("synth");
      return;
    }

    if (graph?.microphone) {
      setMode("mic");
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError("Live microphone input is unavailable here. Synth Pulse is ready to use.");
      return;
    }

    setMicPending(true);
    let stream;
    let source;
    try {
      const activeGraph = audioGraphRef.current ?? createAudioGraph();
      audioGraphRef.current = activeGraph;
      if (activeGraph.context.state !== "running") await activeGraph.context.resume();
      audioElementRef.current?.pause();
      setFilePlaying(false);
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      source = activeGraph.context.createMediaStreamSource(stream);
      activeGraph.gain.gain.setTargetAtTime(micSensitivity, activeGraph.context.currentTime, 0.02);
      source.connect(activeGraph.gain);
      activeGraph.gain.connect(activeGraph.analyser);
      activeGraph.microphone = { stream, source };
      setAnalysisVersion((version) => version + 1);
      setMode("mic");
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      source?.disconnect();
      if (!mountedRef.current) return;
      setMicError(
        error?.name === "NotAllowedError"
          ? "Microphone access was denied. Choose Synth Pulse or allow microphone access to use Live Mic."
          : `Live microphone could not start: ${error?.message || "unknown audio error"}`,
      );
    } finally {
      if (mountedRef.current) setMicPending(false);
    }
  }, [micSensitivity]);

  const uploadAudio = useCallback((event) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const supportedType = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/wave"].includes(file.type);
    if (!supportedType && !/\.(mp3|wav)$/i.test(file.name)) {
      setMicError("Choose an MP3 or WAV audio file.");
      return;
    }
    stopMicrophone(audioGraphRef);
    audioElementRef.current?.pause();
    setFilePlaying(false);
    audioRef.current = { bass: 0, mids: 0, highs: 0 };
    setMicError("");
    setAudioFile(file);
    setMode("file");
  }, []);

  const playUploadedAudio = useCallback(async () => {
    const element = audioElementRef.current;
    if (!element || !audioUrl) return;
    setMicError("");
    stopMicrophone(audioGraphRef);
    try {
      const graph = audioGraphRef.current ?? createAudioGraph();
      audioGraphRef.current = graph;
      if (!graph.fileSource) {
        graph.fileSource = graph.context.createMediaElementSource(element);
        graph.fileSource.connect(graph.analyser);
        graph.fileSource.connect(graph.context.destination);
      }
      if (graph.context.state !== "running") await graph.context.resume();
      await element.play();
      setAnalysisVersion((version) => version + 1);
      setFilePlaying(true);
      setMode("file");
    } catch (error) {
      setMicError(`Audio file could not play: ${error?.message || "unknown audio error"}`);
    }
  }, [audioUrl]);

  const pauseUploadedAudio = useCallback(() => {
    audioElementRef.current?.pause();
    setFilePlaying(false);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopMicrophone(audioGraphRef);
      audioElementRef.current?.pause();
      const graph = audioGraphRef.current;
      if (!graph) return;
      graph.fileSource?.disconnect();
      graph.gain?.disconnect();
      graph.analyser.disconnect();
      if (graph.context.state !== "closed") void graph.context.close();
      audioGraphRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mode !== "synth") return undefined;
    let frameId;
    const startedAt = performance.now();
    const update = (now) => {
      const seconds = (now - startedAt) / 1000;
      const kick = Math.pow(Math.max(0, Math.sin(seconds * 2.15)), 12);
      audioRef.current = {
        subBass: 0.08 + kick * 0.62,
        bass: 0.12 + kick * 0.88,
        mids: 0.2 + (Math.sin(seconds * 1.7 + 0.8) + 1) * 0.19,
        highs: 0.08 + (Math.sin(seconds * 4.8 + 1.2) + 1) * 0.12,
        treble: 0.08 + (Math.sin(seconds * 6.2 + 0.4) + 1) * 0.1,
      };
      frameId = window.requestAnimationFrame(update);
    };
    frameId = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frameId);
  }, [mode]);

  useEffect(() => {
    if (mode !== "mic" && mode !== "file") return undefined;
    const analyser = audioGraphRef.current?.analyser;
    if (!analyser) return undefined;
    let frameId;
    const update = () => {
      readBands(analyser, audioRef);
      frameId = window.requestAnimationFrame(update);
    };
    frameId = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frameId);
  }, [analysisVersion, mode]);

  return (
    <DemoStage
      className="audio-demo"
      shadeClassName="audio-fluid-scrim"
      title="Feel the frequency"
      description="Bass, mids, and highs stir a living field of color into motion."
      controls={(
        <>
          <label className="demo-range-control">
            <span>Bass reactivity <output>{bassReactivity.toFixed(1)}×</output></span>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.1"
              value={bassReactivity}
              onChange={(event) => setBassReactivity(Number(event.target.value))}
              aria-label="Bass reactivity"
            />
          </label>
          <label className="demo-range-control">
            <span>Fluid intensity <output>{intensity.toFixed(1)}×</output></span>
            <input
              type="range"
              min="0.4"
              max="1.8"
              step="0.1"
              value={intensity}
              onChange={(event) => setIntensity(Number(event.target.value))}
              aria-label="Fluid intensity"
            />
          </label>
          <label className="demo-range-control">
            <span>Mic sensitivity <output>{micSensitivity.toFixed(1)}×</output></span>
            <input
              type="range"
              min="2"
              max="3"
              step="0.5"
              value={micSensitivity}
              onChange={(event) => {
                const value = Number(event.target.value);
                setMicSensitivity(value);
                const graph = audioGraphRef.current;
                if (graph?.context) graph.gain.gain.setTargetAtTime(value, graph.context.currentTime, 0.02);
              }}
              aria-label="Microphone sensitivity"
            />
          </label>
          <div className="audio-source-controls" role="group" aria-label="Audio source">
            <button type="button" className={mode === "synth" ? "is-selected" : ""} aria-pressed={mode === "synth"} onClick={() => selectMode("synth")}>
              Synth Pulse
            </button>
            <button type="button" className={mode === "mic" ? "is-selected" : ""} aria-pressed={mode === "mic"} onClick={() => selectMode("mic")} disabled={micPending}>
              {micPending ? "Requesting…" : "Live Mic"}
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()}>
              Upload Audio (MP3/WAV)
            </button>
            <input
              ref={fileInputRef}
              className="audio-file-input"
              type="file"
              accept=".mp3,.wav,audio/mpeg,audio/wav,audio/x-wav"
              onChange={uploadAudio}
              aria-label="Choose an MP3 or WAV file"
            />
          </div>
          {audioFile && (
            <div className="audio-file-controls">
              <span title={audioFile.name}>{audioFile.name}</span>
              <button
                type="button"
                className="demo-control-button"
                onClick={filePlaying ? pauseUploadedAudio : playUploadedAudio}
                disabled={!audioUrl}
                aria-label={filePlaying ? "Pause uploaded audio" : "Play uploaded audio"}
              >
                {filePlaying ? "Pause audio" : "Play audio"}
              </button>
            </div>
          )}
          <audio
            ref={audioElementRef}
            className="audio-file-player"
            src={audioUrl || undefined}
            preload="metadata"
            onEnded={() => {
              setFilePlaying(false);
              audioRef.current = { bass: 0, mids: 0, highs: 0 };
            }}
            onError={() => setMicError("This audio file could not be decoded. Try another MP3 or WAV file.")}
            aria-label="Uploaded audio playback"
          />
          <p className="demo-control-note" role="status">
            {mode === "synth"
              ? "A soft internal beat drives the color field."
              : mode === "mic"
                ? "Microphone audio is analyzed locally and never recorded."
                : audioFile
                  ? (filePlaying ? `Now playing ${audioFile.name}` : `${audioFile.name} is ready to play.`)
                  : "Upload an MP3 or WAV file, then play it to drive the fluid."}
          </p>
          {micError && <p className="demo-control-error" role="alert">{micError}</p>}
        </>
      )}
    >
      <AudioFluidCanvas audioRef={audioRef} bassReactivity={bassReactivity} intensity={intensity} />
    </DemoStage>
  );
}
