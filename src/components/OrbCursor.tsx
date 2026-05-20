import { useEffect, useRef } from 'react';

export default function OrbCursor() {
  const haloRef = useRef<HTMLDivElement>(null);
  const coreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const halo = haloRef.current;
    const core = coreRef.current;
    if (!halo || !core) return;

    let tx = -100, ty = -100;
    let cx = -100, cy = -100;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
    };

    const onLeave = () => {
      halo.style.opacity = '0';
      core.style.opacity = '0';
    };

    const onEnter = () => {
      halo.style.opacity = '1';
      core.style.opacity = '1';
    };

    window.addEventListener('mousemove', onMove);
    document.documentElement.addEventListener('mouseleave', onLeave);
    document.documentElement.addEventListener('mouseenter', onEnter);

    const animate = () => {
      cx += (tx - cx) * 0.3;
      cy += (ty - cy) * 0.3;

      halo.style.transform = `translate(${cx - 19}px, ${cy - 19}px)`;
      core.style.transform = `translate(${cx - 4}px, ${cy - 4}px)`;
      requestAnimationFrame(animate);
    };
    const id = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.documentElement.removeEventListener('mouseenter', onEnter);
      cancelAnimationFrame(id);
    };
  }, []);

  return (
    <>
      <div ref={haloRef} className="orb-cursor__core" />
      <div ref={coreRef} className="orb-cursor">
        <div className="orb-cursor__halo" />
        <div className="orb-cursor__ring" />
      </div>
    </>
  );
}
