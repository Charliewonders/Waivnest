import {
  AdditiveBlending, AmbientLight, CanvasTexture, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DirectionalLight, Group, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const GREEN = '#004223';
const ROSE = '#e8c6b4';

function face(lines: [string, number][], background: string, ink: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d')!;
  g.fillStyle = background; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let y = 512 + lines.reduce((s, l) => s + l[1], 0) * 0.36;
  for (const [text, size] of [...lines].reverse()) {
    let s = size;
    const font = () => { g.font = `800 ${s}px 'Schibsted Grotesk Variable', sans-serif`; };
    font();
    while (g.measureText(text).width > 860 && s > 40) { s -= 4; font(); }
    g.letterSpacing = `${-s * 0.03}px`;
    g.fillText(text, 512, y);
    y -= s * 1.02;
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function hangTag(canvas: HTMLCanvasElement, box: HTMLElement, opts: { fee: string; name: string; back: boolean; still: boolean }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: opts.still });
  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);
  const mist = new PMREMGenerator(renderer);
  const room = mist.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture; scene.environmentIntensity = 0.55;
  const key = new DirectionalLight('#fff6ee', 1.6); key.position.set(-3, 4, 6);
  scene.add(key, new AmbientLight('#ffffff', 0.7));

  const R = 1.08;
  const metal = new MeshStandardMaterial({ color: '#d9d4cc', metalness: 1, roughness: 0.22 });
  const cord = new MeshStandardMaterial({ color: GREEN, roughness: 0.85 });
  // Flat print keeps the words at full contrast; a clear coat on top catches the light as it turns.
  const print = (map: CanvasTexture) => new MeshBasicMaterial({ map });
  const gloss = new MeshPhysicalMaterial({ color: '#000000', transparent: true, opacity: 0.16, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, blending: AdditiveBlending });
  const front = face([[opts.fee.replace('\u00a0', ' '), 300], ['to adopt', 140]], '#fffaf6', GREEN);
  const rear = face([[opts.name, 300], ['goes home', 140]], GREEN, ROSE);

  // The pivot is at the top edge of the view, the tag hangs a cord below it.
  const pivot = new Group(); pivot.position.y = 3.05;
  const disc = new Group(); disc.position.y = -3.35;
  const rim = new Mesh(new LatheGeometry([[R - 0.02, -0.085], [R + 0.06, -0.075], [R + 0.095, 0], [R + 0.06, 0.075], [R - 0.02, 0.085]].map(([x, y]) => new Vector2(x!, y!)), 96), metal);
  rim.rotation.x = Math.PI / 2;
  const core = new Mesh(new CylinderGeometry(R, R, 0.12, 96), metal); core.rotation.x = Math.PI / 2;
  const flat = new CircleGeometry(R, 96);
  const a = new Mesh(flat, print(front)); a.position.z = 0.066;
  const b = new Mesh(flat, print(rear)); b.position.z = -0.066; b.rotation.y = Math.PI;
  const shineA = new Mesh(flat, gloss); shineA.position.z = 0.07;
  const shineB = new Mesh(flat, gloss); shineB.position.z = -0.07; shineB.rotation.y = Math.PI;
  const loop = new Mesh(new TorusGeometry(0.13, 0.045, 16, 40), metal); loop.position.y = R + 0.17;
  const ring = new Mesh(new TorusGeometry(0.2, 0.035, 16, 48), metal); ring.position.y = R + 0.42; ring.rotation.y = Math.PI / 2.4;
  disc.add(rim, core, a, b, shineA, shineB, loop, ring);
  const string = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 1.4, 0), new Vector3(0.012, 0, 0), new Vector3(0, -3.35 + R + 0.6, 0)]), 24, 0.022, 8), cord);
  pivot.add(string, disc); scene.add(pivot);

  const size = () => {
    const { clientWidth: w, clientHeight: h } = box;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = 12.6;
    camera.updateProjectionMatrix();
    if (opts.still) paint();
  };

  let swing = opts.still ? 0 : 0.18, swingV = 0, spin = (opts.back ? Math.PI : 0) - (opts.still ? 0 : 0.9), spinV = 0, target = opts.back ? Math.PI : 0, tilt = 0;
  let last = performance.now(), px = 0, frame = 0, visible = true;
  function paint() {
    pivot.rotation.z = swing; pivot.rotation.x = swing * 0.12;
    disc.rotation.y = spin; disc.rotation.z = -swing * 0.25;
    renderer.render(scene, camera);
  }
  size();
  if (opts.still) requestAnimationFrame(() => requestAnimationFrame(paint));
  const move = (e: PointerEvent) => {
    const r = box.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.6);
    const near = Math.max(0, 1 - Math.hypot(dx, dy) / 420);
    const speed = Math.max(-60, Math.min(60, e.clientX - px)); px = e.clientX;
    swingV += speed * near * 0.0016;
    spinV += speed * near * 0.004;
    tilt = Math.max(-1, Math.min(1, dx / 700)) * 0.3;
  };
  const draw = (now: number) => {
    frame = 0;
    // A frame can be stamped earlier than the wake-up on a busy device, so time never runs backwards.
    const dt = Math.max(0, Math.min(0.033, (now - last) / 1000)); last = now;
    // A damped pendulum for the swing and a soft spring for the turn.
    swingV += (-9 * Math.sin(swing) - 0.55 * swingV) * dt; swing += swingV * dt;
    if (Math.abs(swing) > 0.5) { swing = 0.5 * Math.sign(swing); swingV *= -0.3; }
    spinV += (16 * (target + tilt - spin) - 2.6 * spinV) * dt; spin += spinV * dt;
    paint();
    if (visible) frame = requestAnimationFrame(draw);
  };
  const wake = () => { if (!frame && visible && !opts.still) { last = performance.now(); frame = requestAnimationFrame(draw); } };
  const watch = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting && !document.hidden; wake(); });
  watch.observe(box);
  const hidden = () => { visible = !document.hidden; wake(); };
  if (!opts.still) addEventListener('pointermove', move, { passive: true });
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', hidden);
  wake();

  return {
    turn(side: boolean) { target += side === (Math.round(target / Math.PI) % 2 !== 0) ? 0 : Math.PI; if (opts.still) { spin = target; paint(); return; } spinV += 5; swingV += 0.5; wake(); },
    stop() {
      visible = false; cancelAnimationFrame(frame); watch.disconnect();
      removeEventListener('pointermove', move); removeEventListener('resize', size); document.removeEventListener('visibilitychange', hidden);
      scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } });
      front.dispose(); rear.dispose(); room.dispose(); mist.dispose(); renderer.dispose();
    },
  };
}
