import { useEffect, useRef } from "react";

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  size: number; alpha: number;
}

interface ShootingStar {
  x: number; y: number;
  vx: number; vy: number;
  len: number; alpha: number; life: number;
}

export function BackgroundLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef({ x: -9999, y: -9999 });
  const orbTarget = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const orbPos = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf: number;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", resize);
    resize();

    const onMouseMove = (e: MouseEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
      orbTarget.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("mousemove", onMouseMove);

    const COUNT = 70;
    const particles: Particle[] = Array.from({ length: COUNT }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      size: Math.random() * 1.2 + 0.4,
      alpha: Math.random() * 0.4 + 0.15,
    }));

    const stars: ShootingStar[] = [];
    const spawnStar = () => {
      const angle = (Math.random() * 40 - 20) * (Math.PI / 180);
      const speed = Math.random() * 8 + 6;
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height * 0.5,
        vx: Math.cos(angle + Math.PI / 4) * speed,
        vy: Math.sin(angle + Math.PI / 4) * speed,
        len: Math.random() * 100 + 50,
        alpha: 1,
        life: 1,
      });
    };

    let lastStar = 0;
    const STAR_INTERVAL = 3200;

    const render = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      orbPos.current.x += (orbTarget.current.x - orbPos.current.x) * 0.05;
      orbPos.current.y += (orbTarget.current.y - orbPos.current.y) * 0.05;

      // Mouse glow — subtle champagne tint
      const grd = ctx.createRadialGradient(
        orbPos.current.x, orbPos.current.y, 0,
        orbPos.current.x, orbPos.current.y, 260
      );
      grd.addColorStop(0, "rgba(201,169,110,0.06)");
      grd.addColorStop(1, "rgba(201,169,110,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Shooting stars — slate/champagne
      if (now - lastStar > STAR_INTERVAL) { spawnStar(); lastStar = now; }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.x += s.vx; s.y += s.vy;
        s.life -= 0.018; s.alpha = s.life;
        if (s.life <= 0) { stars.splice(i, 1); continue; }

        const tail = { x: s.x - s.vx * (s.len / 8), y: s.y - s.vy * (s.len / 8) };
        const grad = ctx.createLinearGradient(tail.x, tail.y, s.x, s.y);
        grad.addColorStop(0, `rgba(30,41,59,0)`);
        grad.addColorStop(0.6, `rgba(201,169,110,${s.alpha * 0.4})`);
        grad.addColorStop(1, `rgba(30,41,59,${s.alpha * 0.6})`);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(30,41,59,${s.alpha * 0.5})`;
        ctx.fill();
      }

      // Particles — dark slate dots
      for (let i = 0; i < COUNT; i++) {
        const p = particles[i];

        const dx = mouse.current.x - p.x;
        const dy = mouse.current.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 160 && dist > 0) {
          const force = (160 - dist) / 160 * 0.003;
          p.vx += dx / dist * force;
          p.vy += dy / dist * force;
        }

        p.vx *= 0.99; p.vy *= 0.99;
        p.x += p.vx; p.y += p.vy;

        if (p.x < 0) { p.x = 0; p.vx *= -1; }
        if (p.x > canvas.width) { p.x = canvas.width; p.vx *= -1; }
        if (p.y < 0) { p.y = 0; p.vy *= -1; }
        if (p.y > canvas.height) { p.y = canvas.height; p.vy *= -1; }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(30,41,59,${p.alpha * 0.35})`;
        ctx.fill();

        for (let j = i + 1; j < COUNT; j++) {
          const p2 = particles[j];
          const ddx = p.x - p2.x, ddy = p.y - p2.y;
          const d = Math.sqrt(ddx * ddx + ddy * ddy);
          if (d < 90) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(30,41,59,${0.07 * (1 - d / 90)})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden bg-white">
      {/* Dot grid — crisp black */}
      <div
        className="absolute inset-0 opacity-[0.10]"
        style={{
          backgroundImage: "radial-gradient(rgba(0,0,0,1) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      {/* Subtle champagne ambient bloom */}
      <div className="absolute top-1/3 left-1/3 w-[45vw] h-[45vw] rounded-full mix-blend-multiply filter blur-[90px] opacity-[0.09] animate-pulse"
        style={{ background: "radial-gradient(circle, rgba(201,169,110,0.8) 0%, transparent 70%)" }} />
      {/* Subtle slate ambient */}
      <div className="absolute bottom-1/3 right-1/4 w-[35vw] h-[35vw] rounded-full mix-blend-multiply filter blur-[80px] opacity-[0.05] animate-pulse"
        style={{ background: "radial-gradient(circle, rgba(30,41,59,0.6) 0%, transparent 70%)", animationDelay: "3s" }} />
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
