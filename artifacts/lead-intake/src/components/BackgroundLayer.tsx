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

    // Particles
    const COUNT = 80;
    const particles: Particle[] = Array.from({ length: COUNT }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      size: Math.random() * 1.5 + 0.5,
      alpha: Math.random() * 0.5 + 0.2,
    }));

    // Shooting stars
    const stars: ShootingStar[] = [];
    const spawnStar = () => {
      const angle = (Math.random() * 40 - 20) * (Math.PI / 180);
      const speed = Math.random() * 8 + 6;
      stars.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height * 0.5,
        vx: Math.cos(angle + Math.PI / 4) * speed,
        vy: Math.sin(angle + Math.PI / 4) * speed,
        len: Math.random() * 120 + 60,
        alpha: 1,
        life: 1,
      });
    };

    let lastStar = 0;
    const STAR_INTERVAL = 2800;

    const render = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Smooth orb follow
      orbPos.current.x += (orbTarget.current.x - orbPos.current.x) * 0.05;
      orbPos.current.y += (orbTarget.current.y - orbPos.current.y) * 0.05;

      // Mouse glow orb — warm gold on white
      const grd = ctx.createRadialGradient(
        orbPos.current.x, orbPos.current.y, 0,
        orbPos.current.x, orbPos.current.y, 220
      );
      grd.addColorStop(0, "rgba(196,150,26,0.07)");
      grd.addColorStop(1, "rgba(196,150,26,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Shooting stars
      if (now - lastStar > STAR_INTERVAL) {
        spawnStar();
        lastStar = now;
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const s = stars[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.018;
        s.alpha = s.life;
        if (s.life <= 0) { stars.splice(i, 1); continue; }

        const tail = { x: s.x - s.vx * (s.len / 8), y: s.y - s.vy * (s.len / 8) };
        const grad = ctx.createLinearGradient(tail.x, tail.y, s.x, s.y);
        grad.addColorStop(0, `rgba(196,150,26,0)`);
        grad.addColorStop(0.7, `rgba(220,180,40,${s.alpha * 0.5})`);
        grad.addColorStop(1, `rgba(240,200,60,${s.alpha * 0.7})`);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(s.x, s.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Star head glow
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(196,150,26,${s.alpha * 0.8})`;
        ctx.fill();
      }

      // Particles
      for (let i = 0; i < COUNT; i++) {
        const p = particles[i];

        // Subtle cursor attraction
        const dx = mouse.current.x - p.x;
        const dy = mouse.current.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 180 && dist > 0) {
          const force = (180 - dist) / 180 * 0.004;
          p.vx += dx / dist * force;
          p.vy += dy / dist * force;
        }

        // Damping
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) { p.x = 0; p.vx *= -1; }
        if (p.x > canvas.width) { p.x = canvas.width; p.vx *= -1; }
        if (p.y < 0) { p.y = 0; p.vy *= -1; }
        if (p.y > canvas.height) { p.y = canvas.height; p.vy *= -1; }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(196,150,26,${p.alpha * 0.4})`;
        ctx.fill();

        // Connection lines
        for (let j = i + 1; j < COUNT; j++) {
          const p2 = particles[j];
          const ddx = p.x - p2.x;
          const ddy = p.y - p2.y;
          const d = Math.sqrt(ddx * ddx + ddy * ddy);
          if (d < 100) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(196,150,26,${0.08 * (1 - d / 100)})`;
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
    <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden bg-[#FAFAF8]">
      <div
        className="absolute inset-0 opacity-[0.018]"
        style={{
          backgroundImage: "radial-gradient(rgba(196,150,26,1) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />
      <div className="absolute top-1/4 left-1/4 w-[50vw] h-[50vw] rounded-full mix-blend-multiply filter blur-[80px] opacity-[0.07] animate-pulse"
        style={{ background: "radial-gradient(circle, rgba(196,150,26,0.9) 0%, transparent 70%)" }} />
      <div className="absolute top-1/2 right-1/4 w-[35vw] h-[35vw] rounded-full mix-blend-multiply filter blur-[60px] opacity-[0.05] animate-pulse"
        style={{ background: "radial-gradient(circle, rgba(180,130,20,0.7) 0%, transparent 70%)", animationDelay: "2s" }} />
      <div className="absolute bottom-1/4 left-1/2 w-[40vw] h-[40vw] rounded-full mix-blend-multiply filter blur-[70px] opacity-[0.04] animate-pulse"
        style={{ background: "radial-gradient(circle, rgba(0,0,0,0.4) 0%, transparent 70%)", animationDelay: "4s" }} />
      <div className="absolute inset-0" style={{ background: "radial-gradient(circle at center, transparent 30%, rgba(250,250,245,0.6) 100%)" }} />
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
