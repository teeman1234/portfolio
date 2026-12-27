import { useEffect, useRef, useState } from "react";
import { useDemoActive } from "./DemoStage.jsx";

const vertexShader = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const velocityShader = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uVelocity;
  uniform vec2 uPointer;
  uniform vec2 uPointerDelta;
  uniform float uAspect;
  uniform float uDt;
  uniform float uTime;
  uniform float uBass;
  uniform float uBassKick;
  uniform float uMids;
  uniform float uHighs;
  uniform float uBassReactivity;
  uniform float uIntensity;
  uniform float uPointerForce;
  uniform float uAutoForce;
  uniform vec2 uAutoCursor;
  void main() {
    vec2 previousVelocity = (texture2D(uVelocity, vUv).rg - 0.5) * 0.9;
    vec2 advectedUv = clamp(vUv - previousVelocity * uDt * 0.75, 0.002, 0.998);
    vec2 velocity = (texture2D(uVelocity, advectedUv).rg - 0.5) * 0.9;
    vec2 pointerOffset = vUv - uPointer;
    pointerOffset.x *= uAspect;
    float pointerInfluence = exp(-dot(pointerOffset, pointerOffset) * 150.0) * uPointerForce;
    velocity += uPointerDelta * pointerInfluence * (1.8 + uBassKick * uBassReactivity);

    vec2 autoOffset = vUv - uAutoCursor;
    autoOffset.x *= uAspect;
    float autoInfluence = exp(-dot(autoOffset, autoOffset) * 170.0) * uAutoForce;
    vec2 tangent = normalize(vec2(-autoOffset.y, autoOffset.x) + vec2(0.0001));
    velocity += tangent * autoInfluence * (0.12 + uMids * 0.2 + uHighs * 0.12);

    vec2 centerOffset = vUv - 0.5;
    centerOffset.x *= uAspect;
    vec2 broadSwirl = vec2(-centerOffset.y, centerOffset.x) * sin(uTime * 0.55 + length(centerOffset) * 8.0);
    velocity += broadSwirl * uDt * (0.12 + uHighs * 0.13);
    velocity += normalize(uPointerDelta + vec2(0.0001)) * pointerInfluence * uBass * 0.025;
    velocity *= exp(-uDt * 1.7);
    velocity = clamp(velocity * uIntensity, -0.48, 0.48);
    gl_FragColor = vec4(velocity / 0.9 * 0.5 + 0.5, 0.0, 1.0);
  }
`;

const dyeShader = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uDye;
  uniform sampler2D uVelocity;
  uniform vec2 uTexel;
  uniform vec2 uPointer;
  uniform vec2 uAutoCursor;
  uniform float uAspect;
  uniform float uDt;
  uniform float uTime;
  uniform float uBass;
  uniform float uBassKick;
  uniform float uMids;
  uniform float uHighs;
  uniform float uBassReactivity;
  uniform float uIntensity;
  uniform float uPointerForce;
  uniform float uBurst;

  vec3 inkColor(float phase) {
    float hue = fract(phase);
    vec3 cyan = vec3(0.02, 0.88, 1.0);
    vec3 blue = vec3(0.12, 0.28, 1.0);
    vec3 violet = vec3(0.55, 0.18, 1.0);
    vec3 magenta = vec3(1.0, 0.12, 0.64);
    if (hue < 0.33) return mix(cyan, blue, smoothstep(0.0, 0.33, hue));
    if (hue < 0.66) return mix(blue, violet, smoothstep(0.33, 0.66, hue));
    return mix(violet, magenta, smoothstep(0.66, 1.0, hue));
  }

  void main() {
    vec2 velocity = (texture2D(uVelocity, vUv).rg - 0.5) * 0.9;
    vec2 advectedUv = clamp(vUv - velocity * uDt * 0.9, 0.002, 0.998);
    vec3 dye = texture2D(uDye, advectedUv).rgb;
    vec3 blur = (
      texture2D(uDye, vUv + vec2(uTexel.x, 0.0)).rgb +
      texture2D(uDye, vUv - vec2(uTexel.x, 0.0)).rgb +
      texture2D(uDye, vUv + vec2(0.0, uTexel.y)).rgb +
      texture2D(uDye, vUv - vec2(0.0, uTexel.y)).rgb
    ) * 0.25;
    dye = mix(dye, blur, 0.07 + uHighs * 0.08);
    dye *= exp(-uDt * (0.24 + uHighs * 0.11));

    vec2 pointerOffset = vUv - uPointer;
    pointerOffset.x *= uAspect;
    float pointerSplat = exp(-dot(pointerOffset, pointerOffset) * 190.0) * uPointerForce;
    vec2 autoOffset = vUv - uAutoCursor;
    autoOffset.x *= uAspect;
    float autoSplat = exp(-dot(autoOffset, autoOffset) * 145.0);
    float bassSplat = exp(-dot(autoOffset, autoOffset) * 72.0) * uBassKick * uBassReactivity;
    dye += inkColor(uTime * 0.025 + uMids * 0.17) * pointerSplat * (0.26 + uIntensity * 0.32);
    dye += inkColor(uTime * 0.04 + uHighs * 0.2) * autoSplat * (0.045 + uMids * 0.055);
    dye += inkColor(uTime * 0.045 + 0.3 + uHighs * 0.24) * bassSplat * (0.48 + uIntensity * 0.28);

    for (int index = 0; index < 8; index++) {
      float step = float(index);
      float angle = step * 0.785398 + uTime * 0.3;
      vec2 burstCenter = 0.5 + vec2(cos(angle) * 0.13, sin(angle) * 0.1);
      vec2 burstOffset = vUv - burstCenter;
      burstOffset.x *= uAspect;
      float burstSplat = exp(-dot(burstOffset, burstOffset) * 95.0) * uBurst;
      dye += inkColor(step * 0.14 + uMids * 0.18) * burstSplat * 0.72;
    }

    dye = clamp(dye, 0.0, 1.0);
    gl_FragColor = vec4(dye, 1.0);
  }
`;

const displayShader = `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D uDye;
  uniform float uBass;
  uniform float uMids;
  uniform float uTreble;
  void main() {
    vec3 color = texture2D(uDye, vUv).rgb;
    float energy = uBass * 0.24 + uMids * 0.12 + uTreble * 0.08;
    color = pow(color / (1.0 + color * (0.24 - uTreble * 0.08)), vec3(0.82));
    color += vec3(0.0157, 0.0196, 0.047) + vec3(energy * 0.13, energy * 0.06, energy * 0.18);
    gl_FragColor = vec4(color, 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("The WebGL shader could not be allocated.");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || "The fluid shader failed to compile.";
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl, source) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
  let fragment;
  try {
    fragment = compileShader(gl, gl.FRAGMENT_SHADER, source);
  } catch (error) {
    gl.deleteShader(vertex);
    throw error;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    throw new Error("The WebGL program could not be allocated.");
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || "The fluid shader failed to link.";
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

function createTarget(gl, width, height, clearColor) {
  const texture = gl.createTexture();
  const framebuffer = gl.createFramebuffer();
  if (!texture || !framebuffer) {
    if (texture) gl.deleteTexture(texture);
    if (framebuffer) gl.deleteFramebuffer(framebuffer);
    throw new Error("The fluid field could not be allocated.");
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteFramebuffer(framebuffer);
    gl.deleteTexture(texture);
    throw new Error("The browser could not create a fluid simulation buffer.");
  }
  gl.viewport(0, 0, width, height);
  gl.clearColor(...clearColor);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, framebuffer, width, height };
}

function createTargetPair(gl, width, height, clearColor) {
  const read = createTarget(gl, width, height, clearColor);
  let write;
  try {
    write = createTarget(gl, width, height, clearColor);
  } catch (error) {
    deleteTarget(gl, read);
    throw error;
  }
  return {
    read,
    write,
    swap() {
      [this.read, this.write] = [this.write, this.read];
    },
  };
}

function deleteTarget(gl, target) {
  if (!target) return;
  gl.deleteFramebuffer(target.framebuffer);
  gl.deleteTexture(target.texture);
}

function deletePair(gl, pair) {
  if (!pair) return;
  deleteTarget(gl, pair.read);
  deleteTarget(gl, pair.write);
}

function useTexture(gl, program, uniformName, texture, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1i(gl.getUniformLocation(program, uniformName), unit);
}

function drawPass(gl, program, framebuffer, width, height, buffer) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.viewport(0, 0, width, height);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}

function set1f(gl, program, name, value) {
  gl.uniform1f(gl.getUniformLocation(program, name), value);
}

function set2f(gl, program, name, x, y) {
  gl.uniform2f(gl.getUniformLocation(program, name), x, y);
}

export default function AudioFluidCanvas({ audioRef, bassReactivity, intensity }) {
  const canvasRef = useRef(null);
  const activityRef = useRef(false);
  const demoActiveRef = useRef(false);
  const syncActivityRef = useRef(null);
  const settingsRef = useRef({ bassReactivity, intensity });
  const pointerRef = useRef({ x: 0.5, y: 0.5, dx: 0, dy: 0, force: 0 });
  const [error, setError] = useState("");
  const demoActive = useDemoActive();
  demoActiveRef.current = demoActive;
  activityRef.current = demoActive && !document.hidden;
  settingsRef.current = { bassReactivity, intensity };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let gl = null;
    let animationFrame = 0;
    let buffer = null;
    let velocityProgram = null;
    let dyeProgram = null;
    let displayProgram = null;
    let velocityTargets = null;
    let dyeTargets = null;
    let width = 0;
    let height = 0;
    let lastTime = 0;
    let startedAt = 0;
    let previousBass = 0;
    let elapsed = 0;
    let disposed = false;

    const pointer = pointerRef.current;
    const clearResources = () => {
      if (!gl) return;
      deletePair(gl, velocityTargets);
      deletePair(gl, dyeTargets);
      if (velocityProgram) gl.deleteProgram(velocityProgram);
      if (dyeProgram) gl.deleteProgram(dyeProgram);
      if (displayProgram) gl.deleteProgram(displayProgram);
      if (buffer) gl.deleteBuffer(buffer);
      velocityTargets = null;
      dyeTargets = null;
      velocityProgram = null;
      dyeProgram = null;
      displayProgram = null;
      buffer = null;
    };

    const resize = () => {
      const nextWidth = Math.max(1, Math.floor(canvas.clientWidth));
      const nextHeight = Math.max(1, Math.floor(canvas.clientHeight));
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      canvas.width = width;
      canvas.height = height;
      if (!gl || !velocityProgram) return;

      deletePair(gl, velocityTargets);
      deletePair(gl, dyeTargets);
      const aspect = width / height;
      const simSize = 128;
      const dyeSize = 512;
      const simWidth = Math.max(2, Math.round(simSize * Math.min(aspect, 1)));
      const simHeight = Math.max(2, Math.round(simSize * Math.min(1 / aspect, 1)));
      const dyeWidth = Math.max(2, Math.round(dyeSize * Math.min(aspect, 1)));
      const dyeHeight = Math.max(2, Math.round(dyeSize * Math.min(1 / aspect, 1)));
      velocityTargets = createTargetPair(gl, simWidth, simHeight, [0.5, 0.5, 0, 1]);
      dyeTargets = createTargetPair(gl, dyeWidth, dyeHeight, [0, 0, 0, 1]);
    };

    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) {
        pointer.force = 0;
        return;
      }
      const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const y = 1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      pointer.dx += x - pointer.x;
      pointer.dy += y - pointer.y;
      pointer.x = x;
      pointer.y = y;
      pointer.force = Math.min(1, pointer.force + (event.pointerType === "touch" ? 0.8 : 0.35));
    };
    const onPointerDown = (event) => {
      onPointerMove(event);
      pointer.force = 1;
    };
    const onPointerUp = () => { pointer.force = 0; };
    const onBlur = () => { pointer.force = 0; };
    const onResize = () => resize();
    let scheduleFrame;
    let updateActivity;

    try {
      gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "default" });
      if (!gl) throw new Error("WebGL is unavailable; try enabling hardware acceleration in your browser.");
      velocityProgram = createProgram(gl, velocityShader);
      dyeProgram = createProgram(gl, dyeShader);
      displayProgram = createProgram(gl, displayShader);
      buffer = gl.createBuffer();
      if (!buffer) throw new Error("The fluid canvas could not allocate its geometry buffer.");
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.disable(gl.BLEND);
      resize();
      setError("");

      const render = (time) => {
        animationFrame = 0;
        if (disposed || !gl || !velocityTargets || !dyeTargets) return;
        if (!activityRef.current) return;
        const now = time * 0.001;
        const dt = lastTime ? Math.min(now - lastTime, 0.033) : 0.016;
        lastTime = now;
        if (!startedAt) startedAt = now;
        elapsed = now - startedAt;

        const bands = audioRef.current;
        const bass = Math.min(1, Math.max(0, bands.bass || 0));
        const mids = Math.min(1, Math.max(0, bands.mids || 0));
        const highs = Math.min(1, Math.max(0, bands.highs || 0));
        const treble = Math.min(1, Math.max(0, (bands.treble ?? bands.highs) || 0));
        const bassKick = Math.max(0, bass - previousBass - 0.015);
        previousBass = bass;
        const autoCursor = [
          0.5 + Math.cos(elapsed * 0.43) * 0.17,
          0.5 + Math.sin(elapsed * 0.61) * 0.13,
        ];
        const aspect = width / height;
        const settings = settingsRef.current;
        const burst = Math.max(0, 1 - elapsed / 2.5);

        drawPass(gl, velocityProgram, velocityTargets.write.framebuffer, velocityTargets.write.width, velocityTargets.write.height, buffer);
        useTexture(gl, velocityProgram, "uVelocity", velocityTargets.read.texture, 0);
        set2f(gl, velocityProgram, "uPointer", pointer.x, pointer.y);
        set2f(gl, velocityProgram, "uPointerDelta", pointer.dx, pointer.dy);
        set2f(gl, velocityProgram, "uAutoCursor", autoCursor[0], autoCursor[1]);
        set1f(gl, velocityProgram, "uAspect", aspect);
        set1f(gl, velocityProgram, "uDt", dt);
        set1f(gl, velocityProgram, "uTime", elapsed);
        set1f(gl, velocityProgram, "uBass", bass);
        set1f(gl, velocityProgram, "uBassKick", bassKick);
        set1f(gl, velocityProgram, "uMids", mids);
        set1f(gl, velocityProgram, "uHighs", highs);
        set1f(gl, velocityProgram, "uBassReactivity", settings.bassReactivity);
        set1f(gl, velocityProgram, "uIntensity", settings.intensity);
        set1f(gl, velocityProgram, "uPointerForce", pointer.force);
        set1f(gl, velocityProgram, "uAutoForce", 1);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        velocityTargets.swap();

        drawPass(gl, dyeProgram, dyeTargets.write.framebuffer, dyeTargets.write.width, dyeTargets.write.height, buffer);
        useTexture(gl, dyeProgram, "uDye", dyeTargets.read.texture, 0);
        useTexture(gl, dyeProgram, "uVelocity", velocityTargets.read.texture, 1);
        set2f(gl, dyeProgram, "uTexel", 1 / dyeTargets.read.width, 1 / dyeTargets.read.height);
        set2f(gl, dyeProgram, "uPointer", pointer.x, pointer.y);
        set2f(gl, dyeProgram, "uAutoCursor", autoCursor[0], autoCursor[1]);
        set1f(gl, dyeProgram, "uAspect", aspect);
        set1f(gl, dyeProgram, "uDt", dt);
        set1f(gl, dyeProgram, "uTime", elapsed);
        set1f(gl, dyeProgram, "uBass", bass);
        set1f(gl, dyeProgram, "uBassKick", bassKick);
        set1f(gl, dyeProgram, "uMids", mids);
        set1f(gl, dyeProgram, "uHighs", highs);
        set1f(gl, dyeProgram, "uBassReactivity", settings.bassReactivity);
        set1f(gl, dyeProgram, "uIntensity", settings.intensity);
        set1f(gl, dyeProgram, "uPointerForce", pointer.force);
        set1f(gl, dyeProgram, "uBurst", burst);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        dyeTargets.swap();

        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, width, height);
        gl.useProgram(displayProgram);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        useTexture(gl, displayProgram, "uDye", dyeTargets.read.texture, 0);
        set1f(gl, displayProgram, "uBass", bass);
        set1f(gl, displayProgram, "uMids", mids);
        set1f(gl, displayProgram, "uTreble", treble);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        canvas.parentElement?.style.setProperty("--audio-bass-glow", String(bass));
        canvas.parentElement?.style.setProperty("--audio-treble-glow", String(treble));
        pointer.dx = 0;
        pointer.dy = 0;
        pointer.force *= 0.94;
        scheduleFrame();
      };
      scheduleFrame = () => {
        if (disposed || !activityRef.current || animationFrame) return;
        animationFrame = window.requestAnimationFrame(render);
      };
      updateActivity = () => {
        activityRef.current = demoActiveRef.current && !document.hidden;
        if (!activityRef.current) {
          window.cancelAnimationFrame(animationFrame);
          animationFrame = 0;
          lastTime = 0;
          return;
        }
        lastTime = 0;
        scheduleFrame();
      };
      syncActivityRef.current = updateActivity;

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointerup", onPointerUp, { passive: true });
      window.addEventListener("pointercancel", onPointerUp, { passive: true });
      window.addEventListener("blur", onBlur);
      window.addEventListener("resize", onResize);
      document.addEventListener("visibilitychange", updateActivity);
      updateActivity();
    } catch (setupError) {
      clearResources();
      const message = setupError instanceof Error ? setupError.message : "The fluid scene could not start.";
      setError(message);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", updateActivity);
      if (syncActivityRef.current === updateActivity) syncActivityRef.current = null;
      clearResources();
    };
  }, [audioRef]);

  useEffect(() => {
    syncActivityRef.current?.();
  }, [demoActive]);

  return (
    <>
      <canvas ref={canvasRef} className="audio-fluid-canvas" aria-hidden="true" />
      {error && <p className="audio-fluid-error" role="alert">{error}</p>}
    </>
  );
}
