import { useState, useEffect, useRef, useCallback } from 'react';
import { Client } from '@gradio/client';

/* ============================================
   ASSET CONSTANTS
   ============================================ */
const PORTAL_BG = 'https://res.cloudinary.com/dsdhxhhqh/image/upload/v1779974947/portal_bg_mu60k9.png';
const CURTAIN_LEFT = 'https://res.cloudinary.com/dsdhxhhqh/image/upload/v1779975070/curtain_left_cdht6q.png';
const CURTAIN_RIGHT = 'https://res.cloudinary.com/dsdhxhhqh/image/upload/v1779975071/curtain_right_a9bn3i.png';
const WORLD_BG = 'https://res.cloudinary.com/dsdhxhhqh/image/upload/v1779975077/world_bg_jzzcn1.jpg';



/* ============================================
   MATH UTILITIES
   ============================================ */
const easeInOut = (t: number): number =>
  t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

const lerp = (a: number, b: number, t: number): number =>
  a + (b - a) * t;

const clamp = (val: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, val));

/* ============================================
   PARALLAX MAGNITUDES
   ============================================ */
const MAG = {
  world: 6,
  portal: 7,
  curtainL: 14,
  curtainR: 14,
};

/* ============================================
   HOOKS
   ============================================ */

/** Responsive hook: true if viewport < 768px */
function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 767px)');
    const handler = (e: MediaQueryListEvent | MediaQueryList) => setIsMobile(e.matches);
    handler(mql);
    mql.addEventListener('change', handler as (e: MediaQueryListEvent) => void);
    return () => mql.removeEventListener('change', handler as (e: MediaQueryListEvent) => void);
  }, []);
  return isMobile;
}



/* ============================================
   MAIN APP
   ============================================ */
export default function App() {
  useIsMobile(); // keep hook active for ScrollCue responsive

  /* ----- Refs for direct DOM manipulation (60fps) ----- */
  const worldRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const curtainLRef = useRef<HTMLDivElement>(null);
  const curtainRRef = useRef<HTMLDivElement>(null);
  const translationRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);


  /* ----- State ----- */
  const [curtainsOpen, setCurtainsOpen] = useState(false);
  const [uiVisible, setUiVisible] = useState(false);
  const [transitionsEnabled, setTransitionsEnabled] = useState(true);

  /* ----- Mutable refs for animation loop ----- */
  const scrollProgress = useRef(0);
  const mouseTarget = useRef({ x: 0, y: 0 });
  const mouseCurrent = useRef({ x: 0, y: 0 });
  const rafId = useRef<number>(0);

  /* ----- Entrance animation sequence ----- */
  useEffect(() => {
    const t1 = setTimeout(() => setCurtainsOpen(true), 100);
    const t2 = setTimeout(() => setUiVisible(true), 600);
    const t3 = setTimeout(() => setTransitionsEnabled(false), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  /* ----- Scroll tracking ----- */
  const handleScroll = useCallback(() => {
    const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollableHeight > 0) {
      scrollProgress.current = clamp(window.scrollY / scrollableHeight, 0, 1);
    }
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  /* ----- Mouse tracking ----- */
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseTarget.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseTarget.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  /* ----- RAF Render Loop ----- */
  useEffect(() => {
    const tick = () => {
      // Smooth mouse interpolation
      mouseCurrent.current.x = lerp(mouseCurrent.current.x, mouseTarget.current.x, 0.07);
      mouseCurrent.current.y = lerp(mouseCurrent.current.y, mouseTarget.current.y, 0.07);
      const rx = mouseCurrent.current.x;
      const ry = mouseCurrent.current.y;

      const sp = scrollProgress.current;
      const easedSp = easeInOut(clamp(sp, 0, 1));

      /* --- World Layer --- */
      if (worldRef.current) {
        const worldScale = lerp(1, 1.18, sp);
        worldRef.current.style.transform = `scale(${worldScale}) translate3d(${rx * MAG.world}px, ${ry * MAG.world}px, 0)`;
      }

      /* --- Portal Frame --- */
      if (portalRef.current) {
        const portalScale = lerp(1, 7.5, sp);
        const portalOpacity = clamp(1 - (sp - 0.65) / 0.2, 0, 1);
        portalRef.current.style.transform = `scale(${portalScale}) translate3d(${rx * MAG.portal}px, ${ry * MAG.portal}px, 0)`;
        portalRef.current.style.opacity = String(portalOpacity);
      }

      /* --- Curtain Left --- */
      if (curtainLRef.current) {
        const curtainOpenShift = curtainsOpen ? 62 : 0;
        const curtainScrollShift = easedSp * 150;
        const totalShift = curtainOpenShift + curtainScrollShift;
        const curtainScrollScale = lerp(1, 1.3, sp);
        curtainLRef.current.style.transform = `translateX(calc(-${totalShift}% + ${rx * MAG.curtainL}px)) translateY(${ry * MAG.curtainL * 0.3}px) scale(${curtainScrollScale}) translateZ(0)`;
      }

      /* --- Curtain Right --- */
      if (curtainRRef.current) {
        const curtainOpenShift = curtainsOpen ? 62 : 0;
        const curtainScrollShift = easedSp * 150;
        const totalShift = curtainOpenShift + curtainScrollShift;
        const curtainScrollScale = lerp(1, 1.3, sp);
        curtainRRef.current.style.transform = `translateX(calc(${totalShift}% + ${rx * MAG.curtainR}px)) translateY(${ry * MAG.curtainR * 0.3}px) scale(${curtainScrollScale}) translateZ(0)`;
      }

      /* --- Scroll Cue --- */
      if (scrollCueRef.current) {
        const cueOpacity = clamp(1 - sp / 0.3, 0, 1);
        scrollCueRef.current.style.opacity = String(cueOpacity);
        scrollCueRef.current.style.pointerEvents = cueOpacity > 0.1 ? 'auto' : 'none';
      }

      /* --- Translation Section --- */
      if (translationRef.current) {
        const transOpacity = clamp((sp - 0.7) / 0.2, 0, 1);
        translationRef.current.style.opacity = String(transOpacity);
        translationRef.current.style.pointerEvents = transOpacity > 0.1 ? 'auto' : 'none';
        const transY = lerp(40, 0, transOpacity);
        translationRef.current.style.transform = `translate3d(-50%, calc(-50% + ${transY}px), 0)`;
      }

      rafId.current = requestAnimationFrame(tick);
    };

    rafId.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId.current);
  }, [curtainsOpen]);

  /* ----- Curtain transition style ----- */
  const curtainTransition = transitionsEnabled
    ? 'transform 1.6s cubic-bezier(0.62, 0.05, 0.36, 1)'
    : 'none';

  /* ============================================
     RENDER
     ============================================ */
  return (
    <>
      {/* Scroll spacer: 480vh total height */}
      <div style={{ height: '480vh', position: 'relative' }}>
        {/* Sticky viewport container */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            width: '100%',
            height: '100vh',
            overflow: 'hidden',
          }}
        >
          {/* ===== WORLD LAYER ===== */}
          <div
            ref={worldRef}
            style={{
              position: 'absolute',
              inset: '-40px',
              backgroundImage: `url(${WORLD_BG})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              willChange: 'transform',
              zIndex: 1,
            }}
          />

          {/* ===== PORTAL FRAME ===== */}
          <div
            ref={portalRef}
            style={{
              position: 'absolute',
              inset: '-20px',
              backgroundImage: `url(${PORTAL_BG})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              transformOrigin: '52% 38%',
              willChange: 'transform, opacity',
              zIndex: 10,
            }}
          />

          {/* ===== CURTAIN LEFT ===== */}
          <div
            ref={curtainLRef}
            style={{
              position: 'absolute',
              top: '-5%',
              left: '-5%',
              width: '60%',
              height: '110%',
              backgroundImage: `url(${CURTAIN_LEFT})`,
              backgroundSize: 'cover',
              backgroundPosition: 'right center',
              willChange: 'transform',
              zIndex: 20,
              transition: curtainTransition,
            }}
          />

          {/* ===== CURTAIN RIGHT ===== */}
          <div
            ref={curtainRRef}
            style={{
              position: 'absolute',
              top: '-5%',
              right: '-5%',
              width: '60%',
              height: '110%',
              backgroundImage: `url(${CURTAIN_RIGHT})`,
              backgroundSize: 'cover',
              backgroundPosition: 'left center',
              willChange: 'transform',
              zIndex: 20,
              transition: curtainTransition,
            }}
          />

          {/* ===== SCROLL CUE ===== */}
          <ScrollCue uiVisible={uiVisible} scrollCueRef={scrollCueRef} />

          {/* ===== TRANSLATION SECTION ===== */}
          <TranslationSection translationRef={translationRef} />
        </div>
      </div>
    </>
  );
}



/* ============================================
   SCROLL CUE (DESCEND)
   ============================================ */
function ScrollCue({ uiVisible, scrollCueRef }: { uiVisible: boolean; scrollCueRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div
      ref={scrollCueRef}
      style={{
        position: 'absolute',
        bottom: 36,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 10,
        zIndex: 42,
        opacity: uiVisible ? 1 : 0,
        transition: 'opacity 0.9s ease 0.7s',
      }}
    >
      <span
        style={{
          fontFamily: "'Imprima', sans-serif",
          textTransform: 'uppercase',
          fontSize: 10,
          letterSpacing: '0.22em',
          color: 'rgba(255,255,255,0.6)',
        }}
      >
        Descend
      </span>
      <div
        style={{
          width: 34,
          height: 34,
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.3)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'bobUp 1.8s ease-in-out infinite',
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M2 4l4 4 4-4"
            stroke="rgba(255,255,255,0.6)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

/* ============================================
   TRANSLATION SECTION
   ============================================ */
function TranslationSection({ translationRef }: { translationRef: React.RefObject<HTMLDivElement | null> }) {
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [statusType, setStatusType] = useState<'error' | 'info' | ''>('');
  const [loading, setLoading] = useState(false);

  const handleTranslate = async () => {
    if (!inputText.trim()) {
      setStatusMsg('Vui lòng nhập văn bản tiếng Anh cần dịch.');
      setStatusType('error');
      return;
    }

    setLoading(true);
    setStatusMsg('');
    setStatusType('');

    try {
      const token = import.meta.env.VITE_HF_TOKEN;
      const client = await Client.connect("npminhtri/transtion", token ? { token } : {});
      const result = (await client.predict("/translate_text", {
        input_text: inputText,
      })) as any;

      if (result && result.data && result.data[0]) {
        setOutputText(result.data[0] as string);
        setStatusMsg('');
        setStatusType('');
      } else {
        throw new Error('No translation returned');
      }
    } catch (err) {
      console.error(err);
      setStatusMsg('Không thể dịch lúc này. Vui lòng thử lại.');
      setStatusType('error');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setInputText('');
    setOutputText('');
    setStatusMsg('');
    setStatusType('');
  };

  return (
    <div
      ref={translationRef}
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate3d(-50%, -50%, 0)',
        width: '90%',
        maxWidth: '850px',
        maxHeight: '85vh',
        backgroundColor: 'rgba(10, 6, 8, 0.82)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(38, 209, 117, 0.25)',
        borderRadius: '16px',
        padding: '30px',
        boxShadow: '0 30px 60px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        color: '#ffffff',
        fontFamily: "'Imprima', sans-serif",
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        zIndex: 30,
        opacity: 0,
        pointerEvents: 'none',
        overflowY: 'auto',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <h2
          style={{
            fontFamily: "'Viaoda Libre', serif",
            fontSize: '2.5rem',
            color: '#26d175',
            marginBottom: '8px',
            textShadow: '0 0 10px rgba(38, 209, 117, 0.3)',
          }}
        >
          Reverie Translator
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.95rem' }}>
          Dịch thuật Anh - Việt trực tuyến hỗ trợ bởi AI
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
        {/* Input Box */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label
            style={{
              fontSize: '0.85rem',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            Tiếng Anh (English)
          </label>
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Nhập văn bản tiếng Anh cần dịch..."
            style={{
              width: '100%',
              height: '180px',
              backgroundColor: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '8px',
              padding: '16px',
              color: '#ffffff',
              fontSize: '1rem',
              fontFamily: "'Imprima', sans-serif",
              resize: 'none',
              outline: 'none',
              transition: 'border-color 0.3s, box-shadow 0.3s',
            }}
            onFocus={(e) => {
              e.target.style.borderColor = '#26d175';
              e.target.style.boxShadow = '0 0 8px rgba(38, 209, 117, 0.2)';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = 'rgba(255, 255, 255, 0.1)';
              e.target.style.boxShadow = 'none';
            }}
          />
        </div>

        {/* Output Box */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label
            style={{
              fontSize: '0.85rem',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              color: 'rgba(255,255,255,0.6)',
            }}
          >
            Tiếng Việt (Vietnamese)
          </label>
          <textarea
            readOnly
            value={outputText}
            placeholder="Bản dịch sẽ xuất hiện ở đây..."
            style={{
              width: '100%',
              height: '180px',
              backgroundColor: 'rgba(255, 255, 255, 0.01)',
              border: '1px solid rgba(255, 255, 255, 0.05)',
              borderRadius: '8px',
              padding: '16px',
              color: '#ffffff',
              fontSize: '1rem',
              fontFamily: "'Imprima', sans-serif",
              resize: 'none',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {/* Status Messages */}
      {statusMsg && (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: '6px',
            fontSize: '0.9rem',
            textAlign: 'center',
            backgroundColor: statusType === 'error' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(38, 209, 117, 0.1)',
            border: `1px solid ${statusType === 'error' ? 'rgba(239, 68, 68, 0.2)' : 'rgba(38, 209, 117, 0.2)'}`,
            color: statusType === 'error' ? '#ef4444' : '#26d175',
            transition: 'all 0.3s ease',
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* Buttons */}
      <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
        <button
          onClick={handleTranslate}
          disabled={loading}
          style={{
            backgroundColor: loading ? 'rgba(38, 209, 117, 0.5)' : '#26d175',
            color: '#0a0608',
            fontWeight: 600,
            fontSize: '1rem',
            padding: '12px 36px',
            borderRadius: '6px',
            border: 'none',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontFamily: "'Imprima', sans-serif",
            transition: 'background-color 0.3s, transform 0.2s',
          }}
          onMouseOver={(e) => {
            if (!loading) {
              e.currentTarget.style.backgroundColor = '#1fb863';
              e.currentTarget.style.transform = 'translateY(-2px)';
            }
          }}
          onMouseOut={(e) => {
            if (!loading) {
              e.currentTarget.style.backgroundColor = '#26d175';
              e.currentTarget.style.transform = 'none';
            }
          }}
        >
          {loading ? 'Đang dịch...' : 'Dịch (Submit)'}
        </button>

        <button
          onClick={handleClear}
          style={{
            backgroundColor: 'transparent',
            color: '#ffffff',
            border: '1px solid rgba(255, 255, 255, 0.2)',
            fontSize: '1rem',
            padding: '12px 24px',
            borderRadius: '6px',
            cursor: 'pointer',
            fontFamily: "'Imprima', sans-serif",
            transition: 'background-color 0.3s, border-color 0.3s, transform 0.2s',
          }}
          onMouseOver={(e) => {
            e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.4)';
            e.currentTarget.style.transform = 'translateY(-2px)';
          }}
          onMouseOut={(e) => {
            e.currentTarget.style.backgroundColor = 'transparent';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.2)';
            e.currentTarget.style.transform = 'none';
          }}
        >
          Xóa (Clear)
        </button>
      </div>
    </div>
  );
}
