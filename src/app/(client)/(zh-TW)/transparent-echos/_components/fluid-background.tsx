"use client";

import { useEffect, useRef } from "react";

/**
 * 可調參數。單位說明：
 * - 「格」是流體模擬網格的一格（SIM_HEIGHT 決定畫面高度切成幾格）
 * - uv 是整個畫面的比例座標（0–1）
 */
const CONFIG = {
  /** 流體模擬網格的高度（格）；越大越細緻、越吃效能 */
  SIM_HEIGHT: 144,
  /** 顏料位移貼圖的高度（px） */
  DISPLACEMENT_HEIGHT: 288,
  /** 解壓力方程式的迭代次數；越多水流越像不可壓縮的液體 */
  PRESSURE_ITERATIONS: 20,
  /** 水流每秒衰減的速率；越小，攪動後流得越久 */
  VELOCITY_DECAY: 0.9,
  /** 顏料每秒流回原位的速率；0 = 永不回復 */
  RELAX_RATE: 0.3,
  /** 游標影響範圍（越大越寬） */
  SPLAT_RADIUS: 0.0035,
  /** 游標移動帶動水流的力道 */
  SPLAT_FORCE: 14,
  /** 游標把顏料往外排開的力道（水轉印的「排斥」感） */
  PUSH_FORCE: 5,
  /** 沒人碰的時候，水面自己緩慢流動的力道；0 = 完全靜止 */
  IDLE_FLOW: 1.4,
  /** 毛玻璃折射的扭曲強度（uv） */
  GLASS_DISTORTION: 0.014,
  /** 毛玻璃顆粒大小（CSS px）；越小越細 */
  GLASS_GRAIN: 2.6,
  /** 被推開處的色散（油膜般的彩色邊緣）強度 */
  CHROMA: 0.22,
  /** 畫布解析度上限倍率 */
  MAX_DPR: 1.5,
};

const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  // 不需要頂點資料：用頂點編號湊出一個蓋滿畫面的三角形
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const HEADER = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 outColor;
`;

/** 水流自己順著自己流動（self-advection），並加上衰減與閒置時的緩慢流動 */
const ADVECT_VELOCITY = `${HEADER}
uniform sampler2D u_velocity;
uniform vec2 u_texel;
uniform float u_dt;
uniform float u_decay;
uniform float u_idle;
uniform float u_time;
void main() {
  vec2 coord = vUv - u_dt * texture(u_velocity, vUv).xy * u_texel;
  vec2 v = texture(u_velocity, coord).xy * exp(-u_dt * u_decay);
  // x 方向的力只跟 y 有關、y 方向的力只跟 x 有關 → 沒有散度，不會被壓力項抵銷
  vec2 f = vec2(
    sin(vUv.y * 6.0 + u_time * 0.31) + sin(vUv.y * 13.0 - u_time * 0.23),
    sin(vUv.x * 5.0 - u_time * 0.27) + sin(vUv.x * 11.0 + u_time * 0.37)
  );
  outColor = vec4(v + f * u_idle * u_dt, 0.0, 1.0);
}`;

/** 在游標位置加上一團高斯分佈的量：u_value 是定向的（水流），u_push 是往外排開的（顏料位移） */
const SPLAT = `${HEADER}
uniform sampler2D u_target;
uniform vec2 u_point;
uniform float u_aspect;
uniform float u_radius;
uniform vec2 u_value;
uniform float u_push;
void main() {
  vec2 p = vUv - u_point;
  vec2 pa = vec2(p.x * u_aspect, p.y);
  float g = exp(-dot(pa, pa) / u_radius);
  vec2 base = texture(u_target, vUv).xy;
  // 位移是「這個點要去哪裡取色」，往游標中心取色 = 顏色看起來被往外推
  outColor = vec4(base + g * u_value - p * g * u_push, 0.0, 1.0);
}`;

const DIVERGENCE = `${HEADER}
uniform sampler2D u_velocity;
uniform vec2 u_texel;
void main() {
  float l = texture(u_velocity, vUv - vec2(u_texel.x, 0.0)).x;
  float r = texture(u_velocity, vUv + vec2(u_texel.x, 0.0)).x;
  float b = texture(u_velocity, vUv - vec2(0.0, u_texel.y)).y;
  float t = texture(u_velocity, vUv + vec2(0.0, u_texel.y)).y;
  outColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`;

const PRESSURE = `${HEADER}
uniform sampler2D u_pressure;
uniform sampler2D u_divergence;
uniform vec2 u_texel;
void main() {
  float l = texture(u_pressure, vUv - vec2(u_texel.x, 0.0)).x;
  float r = texture(u_pressure, vUv + vec2(u_texel.x, 0.0)).x;
  float b = texture(u_pressure, vUv - vec2(0.0, u_texel.y)).x;
  float t = texture(u_pressure, vUv + vec2(0.0, u_texel.y)).x;
  float d = texture(u_divergence, vUv).x;
  outColor = vec4((l + r + b + t - d) * 0.25, 0.0, 0.0, 1.0);
}`;

/** 扣掉壓力梯度，讓水流不可壓縮：被推開的水會繞到旁邊，形成滑順的渦流 */
const GRADIENT_SUBTRACT = `${HEADER}
uniform sampler2D u_pressure;
uniform sampler2D u_velocity;
uniform vec2 u_texel;
void main() {
  float l = texture(u_pressure, vUv - vec2(u_texel.x, 0.0)).x;
  float r = texture(u_pressure, vUv + vec2(u_texel.x, 0.0)).x;
  float b = texture(u_pressure, vUv - vec2(0.0, u_texel.y)).x;
  float t = texture(u_pressure, vUv + vec2(0.0, u_texel.y)).x;
  vec2 v = texture(u_velocity, vUv).xy - 0.5 * vec2(r - l, t - b);
  outColor = vec4(v, 0.0, 1.0);
}`;

/**
 * 顏料位移 D 跟著水流走：畫面上每個點最後取色的位置是 uv + D。
 * 存「位移」而不是「絕對座標」，half-float 的精度才夠。
 */
const ADVECT_DISPLACEMENT = `${HEADER}
uniform sampler2D u_displacement;
uniform sampler2D u_velocity;
uniform vec2 u_simTexel;
uniform float u_dt;
uniform float u_relax;
void main() {
  vec2 step = u_dt * texture(u_velocity, vUv).xy * u_simTexel;
  vec2 d = texture(u_displacement, vUv - step).xy - step;
  outColor = vec4(d * exp(-u_dt * u_relax), 0.0, 1.0);
}`;

const DISPLAY = `${HEADER}
uniform sampler2D u_image;
uniform sampler2D u_displacement;
uniform sampler2D u_velocity;
uniform vec2 u_cssSize;
uniform vec2 u_cover;
uniform float u_simHeight;
uniform float u_glass;
uniform float u_grain;
uniform float u_chroma;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
vec3 image(vec2 uv) {
  // 讓圖片以 cover 的方式鋪滿畫面
  return texture(u_image, (uv - 0.5) * u_cover + 0.5).rgb;
}

void main() {
  vec2 d = texture(u_displacement, vUv).xy;

  // 毛玻璃：每個小顆粒把光線折射到稍微不同的方向（細顆粒 + 一點較粗的起伏）
  vec2 px = vUv * u_cssSize;
  vec2 grain = vec2(noise(px / u_grain), noise(px / u_grain + 71.7)) - 0.5;
  vec2 coarse = vec2(noise(px / (u_grain * 4.0) + 13.1), noise(px / (u_grain * 4.0) + 5.3)) - 0.5;
  vec2 glass = (grain * 0.75 + coarse * 0.25) * u_glass;

  vec2 uv = vUv + d + glass;

  // 被推開得越多，三原色取樣位置錯開越多 → 油膜般的彩色邊緣
  vec2 split = d * u_chroma;
  vec3 color = vec3(image(uv + split).r, image(uv).g, image(uv - split).b);

  // 水流快的地方帶一點反光
  float speed = length(texture(u_velocity, vUv).xy) / u_simHeight;
  color = mix(color, vec3(1.0), clamp(speed * 0.35, 0.0, 0.1));

  outColor = vec4(color, 1.0);
}`;

type Target = { texture: WebGLTexture; fbo: WebGLFramebuffer };
type DoubleTarget = { read: Target; write: Target; swap: () => void };

/**
 * 互動背景：把圖片當成浮在水面上的顏料，游標（或手指）劃過時顏料會被滑順地推開、
 * 帶著流動，之後慢慢流回原位；最上面再疊一層毛玻璃折射。
 *
 * 用 WebGL2 做即時流體模擬。不支援、圖片載入失敗、或使用者開啟「減少動態效果」時
 * 什麼都不畫（畫布維持透明），所以底下要另外放一張靜態背景當後備。
 */
export function FluidBackground({ src }: { src: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    // 要能把 half-float 貼圖當成繪製目標，模擬才存得下帶正負號的小數
    if (!gl || !gl.getExtension("EXT_color_buffer_float")) return;

    let disposed = false;
    let frame = 0;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "shader compile failed");
      return shader;
    };

    const vertexShader = compile(gl.VERTEX_SHADER, VERTEX);
    const createProgram = (fragment: string) => {
      const program = gl.createProgram()!;
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(program) ?? "program link failed");
      const locations = new Map<string, WebGLUniformLocation | null>();
      const loc = (name: string) => {
        if (!locations.has(name))
          locations.set(name, gl.getUniformLocation(program, name));
        return locations.get(name)!;
      };
      return { program, loc };
    };

    let programs: Record<
      | "advectVelocity"
      | "splat"
      | "divergence"
      | "pressure"
      | "gradient"
      | "advectDisplacement"
      | "display",
      ReturnType<typeof createProgram>
    >;
    try {
      programs = {
        advectVelocity: createProgram(ADVECT_VELOCITY),
        splat: createProgram(SPLAT),
        divergence: createProgram(DIVERGENCE),
        pressure: createProgram(PRESSURE),
        gradient: createProgram(GRADIENT_SUBTRACT),
        advectDisplacement: createProgram(ADVECT_DISPLACEMENT),
        display: createProgram(DISPLAY),
      };
    } catch (error) {
      console.warn("[FluidBackground] 無法建立 shader，改用靜態背景", error);
      return;
    }

    const createTarget = (width: number, height: number): Target => {
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA16F,
        width,
        height,
        0,
        gl.RGBA,
        gl.HALF_FLOAT,
        null,
      );
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0,
      );
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { texture, fbo };
    };
    const createDouble = (width: number, height: number): DoubleTarget => {
      const target = {
        read: createTarget(width, height),
        write: createTarget(width, height),
        swap() {
          [target.read, target.write] = [target.write, target.read];
        },
      };
      return target;
    };
    const destroyTarget = (target: Target) => {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.fbo);
    };

    let sim = { width: 0, height: 0 };
    let disp = { width: 0, height: 0 };
    let velocity: DoubleTarget | null = null;
    let pressure: DoubleTarget | null = null;
    let displacement: DoubleTarget | null = null;
    let divergence: Target | null = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width === width && canvas.height === height && velocity)
        return;
      canvas.width = width;
      canvas.height = height;

      const aspect = width / height;
      // 網格每一格保持正方形，壓力計算才正確
      sim = {
        width: Math.min(512, Math.round(CONFIG.SIM_HEIGHT * aspect)),
        height: CONFIG.SIM_HEIGHT,
      };
      disp = {
        width: Math.min(1024, Math.round(CONFIG.DISPLACEMENT_HEIGHT * aspect)),
        height: CONFIG.DISPLACEMENT_HEIGHT,
      };

      for (const t of [velocity, pressure, displacement]) {
        if (t) {
          destroyTarget(t.read);
          destroyTarget(t.write);
        }
      }
      if (divergence) destroyTarget(divergence);

      velocity = createDouble(sim.width, sim.height);
      pressure = createDouble(sim.width, sim.height);
      displacement = createDouble(disp.width, disp.height);
      divergence = createTarget(sim.width, sim.height);
    };

    /** 把指定的貼圖綁到 uniform，並畫到 target（null = 畫到畫面上） */
    const bind = (
      program: ReturnType<typeof createProgram>,
      textures: Record<string, WebGLTexture>,
    ) => {
      gl.useProgram(program.program);
      Object.entries(textures).forEach(([name, texture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(program.loc(name), unit);
      });
    };
    const draw = (target: Target | null, width: number, height: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
      gl.viewport(0, 0, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // ── 游標 / 手指 ──────────────────────────────────────────
    type Splat = { x: number; y: number; dx: number; dy: number };
    const pending: Splat[] = [];
    let last: { x: number; y: number } | null = null;

    const onMove = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      // WebGL 的 y 軸朝上
      const y = 1 - (clientY - rect.top) / rect.height;
      if (last) {
        const dx = x - last.x;
        const dy = y - last.y;
        if (dx !== 0 || dy !== 0) pending.push({ x, y, dx, dy });
      }
      last = { x, y };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") onMove(e.clientX, e.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) onMove(touch.clientX, touch.clientY);
    };
    // 游標離開或手指放開後，下一次進來不要從舊位置拉一條長長的軌跡
    const onLeave = () => {
      last = null;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchstart", onLeave, { passive: true });
    window.addEventListener("touchend", onLeave, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", resize);

    // ── 每一格 ──────────────────────────────────────────────
    let previous = 0;
    let imageAspect = 1;
    let imageTexture: WebGLTexture | null = null;

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      if (!velocity || !pressure || !displacement || !divergence) return;
      if (!imageTexture) return;

      // 分頁切走再回來時 dt 會很大，限制住才不會整個爆開
      const dt = Math.min((now - previous) / 1000, 1 / 30);
      previous = now;
      const simTexel = [1 / sim.width, 1 / sim.height] as const;
      const aspect = canvas.width / canvas.height;

      // 1. 游標的影響：帶動水流 + 把顏料往外排開
      for (const splat of pending.splice(0)) {
        const speed = Math.hypot(splat.dx * aspect, splat.dy);
        const p = programs.splat;

        bind(p, { u_target: velocity.read.texture });
        gl.uniform2f(p.loc("u_point"), splat.x, splat.y);
        gl.uniform1f(p.loc("u_aspect"), aspect);
        gl.uniform1f(p.loc("u_radius"), CONFIG.SPLAT_RADIUS);
        gl.uniform2f(
          p.loc("u_value"),
          splat.dx * sim.width * CONFIG.SPLAT_FORCE,
          splat.dy * sim.height * CONFIG.SPLAT_FORCE,
        );
        gl.uniform1f(p.loc("u_push"), 0);
        draw(velocity.write, sim.width, sim.height);
        velocity.swap();

        bind(p, { u_target: displacement.read.texture });
        gl.uniform2f(p.loc("u_value"), 0, 0);
        gl.uniform1f(
          p.loc("u_push"),
          Math.min(speed * CONFIG.PUSH_FORCE, 0.35),
        );
        draw(displacement.write, disp.width, disp.height);
        displacement.swap();
      }

      // 2. 水流自己流動
      {
        const p = programs.advectVelocity;
        bind(p, { u_velocity: velocity.read.texture });
        gl.uniform2f(p.loc("u_texel"), ...simTexel);
        gl.uniform1f(p.loc("u_dt"), dt);
        gl.uniform1f(p.loc("u_decay"), CONFIG.VELOCITY_DECAY);
        gl.uniform1f(p.loc("u_idle"), CONFIG.IDLE_FLOW);
        gl.uniform1f(p.loc("u_time"), now / 1000);
        draw(velocity.write, sim.width, sim.height);
        velocity.swap();
      }

      // 3. 讓水流不可壓縮（算散度 → 解壓力 → 扣掉壓力梯度）
      {
        const p = programs.divergence;
        bind(p, { u_velocity: velocity.read.texture });
        gl.uniform2f(p.loc("u_texel"), ...simTexel);
        draw(divergence, sim.width, sim.height);
      }
      {
        const p = programs.pressure;
        for (let i = 0; i < CONFIG.PRESSURE_ITERATIONS; i++) {
          bind(p, {
            u_pressure: pressure.read.texture,
            u_divergence: divergence.texture,
          });
          gl.uniform2f(p.loc("u_texel"), ...simTexel);
          draw(pressure.write, sim.width, sim.height);
          pressure.swap();
        }
      }
      {
        const p = programs.gradient;
        bind(p, {
          u_pressure: pressure.read.texture,
          u_velocity: velocity.read.texture,
        });
        gl.uniform2f(p.loc("u_texel"), ...simTexel);
        draw(velocity.write, sim.width, sim.height);
        velocity.swap();
      }

      // 4. 顏料跟著水流走，並慢慢流回原位
      {
        const p = programs.advectDisplacement;
        bind(p, {
          u_displacement: displacement.read.texture,
          u_velocity: velocity.read.texture,
        });
        gl.uniform2f(p.loc("u_simTexel"), ...simTexel);
        gl.uniform1f(p.loc("u_dt"), dt);
        gl.uniform1f(p.loc("u_relax"), CONFIG.RELAX_RATE);
        draw(displacement.write, disp.width, disp.height);
        displacement.swap();
      }

      // 5. 畫到畫面上
      {
        const p = programs.display;
        bind(p, {
          u_image: imageTexture,
          u_displacement: displacement.read.texture,
          u_velocity: velocity.read.texture,
        });
        gl.uniform2f(
          p.loc("u_cssSize"),
          canvas.clientWidth,
          canvas.clientHeight,
        );
        // cover：畫面比圖片寬就裁上下，反之裁左右
        gl.uniform2f(
          p.loc("u_cover"),
          Math.min(1, aspect / imageAspect),
          Math.min(1, imageAspect / aspect),
        );
        gl.uniform1f(p.loc("u_simHeight"), sim.height);
        gl.uniform1f(p.loc("u_glass"), CONFIG.GLASS_DISTORTION);
        gl.uniform1f(p.loc("u_grain"), CONFIG.GLASS_GRAIN);
        gl.uniform1f(p.loc("u_chroma"), CONFIG.CHROMA);
        draw(null, canvas.width, canvas.height);
      }

      // 第一格畫好才顯示，避免閃一下黑畫面
      canvas.style.opacity = "1";
    };

    // ── 載入圖片後才開始 ────────────────────────────────────
    const image = new Image();
    image.onload = () => {
      if (disposed) return;
      imageAspect = image.naturalWidth / image.naturalHeight;
      const texture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        image,
      );
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      // 顏料被推到畫面外時鏡射回來，邊緣才不會拉出一條條的色帶
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      imageTexture = texture;

      resize();
      previous = performance.now();
      frame = requestAnimationFrame(step);
    };
    image.src = src;

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchstart", onLeave);
      window.removeEventListener("touchend", onLeave);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
      // 主動釋放 GPU 資源，不等瀏覽器回收
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, [src]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 size-full opacity-0 transition-opacity duration-700"
    />
  );
}
