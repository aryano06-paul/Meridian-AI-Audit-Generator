import { useEffect, useRef } from "react";

export function BackgroundLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    let animationFrameId: number;
    
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    
    const particles: { x: number, y: number, vx: number, vy: number }[] = [];
    const particleCount = 60;
    
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
      });
    }
    
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      ctx.fillStyle = "rgba(180, 160, 255, 0.6)";
      
      for (let i = 0; i < particleCount; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        
        if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
        ctx.fill();
        
        for (let j = i + 1; j < particleCount; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          
          if (dist < 120) {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(139, 92, 246, ${0.08 * (1 - dist / 120)})`;
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
          }
        }
      }
      
      animationFrameId = requestAnimationFrame(render);
    };
    
    render();
    
    return () => {
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);
  
  return (
    <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden bg-[#030308]">
      {/* Dot Grid */}
      <div 
        className="absolute inset-0 opacity-[0.03]" 
        style={{
          backgroundImage: "radial-gradient(rgba(139,92,246,1) 1px, transparent 1px)",
          backgroundSize: "24px 24px"
        }}
      />
      
      {/* Ambient Orbs */}
      <div className="absolute top-1/4 left-1/4 w-[40vw] h-[40vw] rounded-full mix-blend-screen filter blur-[60px] opacity-30 animate-pulse" style={{ background: "radial-gradient(circle, rgba(139,92,246,0.8) 0%, rgba(3,3,8,0) 70%)" }} />
      <div className="absolute top-1/2 right-1/4 w-[30vw] h-[30vw] rounded-full mix-blend-screen filter blur-[50px] opacity-20 animate-pulse" style={{ background: "radial-gradient(circle, rgba(236,72,153,0.6) 0%, rgba(3,3,8,0) 70%)", animationDelay: "2s" }} />
      <div className="absolute bottom-1/4 left-1/2 w-[35vw] h-[35vw] rounded-full mix-blend-screen filter blur-[55px] opacity-20 animate-pulse" style={{ background: "radial-gradient(circle, rgba(59,130,246,0.6) 0%, rgba(3,3,8,0) 70%)", animationDelay: "4s" }} />
      
      {/* Radial Vignette */}
      <div className="absolute inset-0" style={{ background: "radial-gradient(circle at center, transparent 40%, rgba(3,3,8,0.8) 100%)" }} />
      
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
