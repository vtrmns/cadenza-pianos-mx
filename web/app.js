/* ==========================================================================
   Cadenza Pianos MX — Functional Showcase Controller
   Lenis Smooth Scroll + GSAP ScrollTrigger + Canvas 2D Frame Scrubbing
   ========================================================================== */
(function () {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";

  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ------------------------------------------------------------------------
     1. Lenis Smooth Scroll synchronized with GSAP Ticker
     ------------------------------------------------------------------------ */
  let lenis = null;
  if (!reducedMotion && typeof window.Lenis !== "undefined") {
    lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    if (hasGSAP) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
    } else {
      function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    }
  }

  function smoothJumpTo(selector) {
    const target = document.querySelector(selector);
    if (!target) return;
    if (lenis) {
      lenis.scrollTo(target, { offset: 0 });
    } else {
      target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
    }
  }

  document.querySelectorAll('a[href^="#"], [data-scroll-target]').forEach((el) => {
    el.addEventListener("click", (e) => {
      const sel = el.getAttribute("data-scroll-target") || el.getAttribute("href");
      if (!sel || sel === "#") return;
      e.preventDefault();
      smoothJumpTo(sel);
    });
  });

  /* ------------------------------------------------------------------------
     1B. Opening Veil Dismissal (exact SVG getTotalLength + SV-01 LCP sync)
     ------------------------------------------------------------------------ */
  const veil = document.getElementById("opening-veil");
  if (veil && !reducedMotion) {
    veil.querySelectorAll(".veil-stroke").forEach((pathEl) => {
      if (typeof pathEl.getTotalLength === "function") {
        const len = Math.ceil(pathEl.getTotalLength()) + 2;
        pathEl.style.setProperty("--path-len", String(len));
      }
    });
  }

  let veilDismissed = false;
  function dismissVeil() {
    if (veilDismissed || !veil) return;
    veilDismissed = true;
    veil.classList.add("is-dismissed");
    setTimeout(() => {
      if (veil && veil.parentNode) veil.style.display = "none";
    }, 850);
  }
  if (reducedMotion) {
    dismissVeil();
  } else {
    setTimeout(dismissVeil, 950);
  }

  /* ------------------------------------------------------------------------
     2. Canvas 2D Pre-Decoded Image-Sequence Engine (Zero Ghosting, Deferred Load)
     ------------------------------------------------------------------------ */
  function createScrollSequence({
    canvasId,
    folder,
    totalFrames,
    staticFrameIndex,
    deferElementId,
    onFirstFrame,
  }) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext("2d", { alpha: false });
    const frames = new Array(totalFrames);
    const decoded = new Array(totalFrames).fill(false);
    let currentFrame = 0;
    let sequenceStarted = false;

    function pad4(n) {
      return String(n).padStart(4, "0");
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      renderCrisp(currentFrame);
    }

    function isReady(index) {
      const img = frames[index];
      return Boolean(img && img.complete && img.naturalWidth > 0 && decoded[index]);
    }

    function findNearestLoaded(index) {
      if (isReady(index)) return frames[index];
      for (let offset = 1; offset < totalFrames; offset++) {
        const down = index - offset;
        const up = index + offset;
        if (down >= 0 && isReady(down)) return frames[down];
        if (up < totalFrames && isReady(up)) return frames[up];
      }
      // Fallback if decoded flag still resolving
      if (frames[index] && frames[index].complete && frames[index].naturalWidth > 0) {
        return frames[index];
      }
      return null;
    }

    function renderCrisp(index) {
      const idx = Math.max(0, Math.min(totalFrames - 1, Math.round(index)));
      currentFrame = idx;
      const img = findNearestLoaded(idx);
      if (!img) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;
      ctx.fillStyle = "#08080A";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    function loadSingle(i, onReady) {
      if (frames[i]) return;
      const img = new Image();
      img.decoding = "async";
      img.src = `${folder}/frame_${pad4(i + 1)}.webp`;
      const finishDecode = () => {
        decoded[i] = true;
        if (onReady) onReady(i);
        if (Math.abs(i - currentFrame) <= 2) renderCrisp(currentFrame);
      };
      img.onload = () => {
        if (typeof img.decode === "function") {
          img.decode().then(finishDecode).catch(finishDecode);
        } else {
          finishDecode();
        }
      };
      frames[i] = img;
    }

    function startFullSequenceLoad() {
      if (sequenceStarted || reducedMotion) return;
      sequenceStarted = true;
      // Phase A: Every 4th frame first for immediate scrub responsiveness
      for (let i = 4; i < totalFrames; i += 4) {
        loadSingle(i);
      }
      // Phase B: Remaining intermediate frames on idle
      const loadRest = () => {
        for (let i = 1; i < totalFrames; i++) {
          if (!frames[i]) loadSingle(i);
        }
      };
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(loadRest, { timeout: 1100 });
      } else {
        setTimeout(loadRest, 350);
      }
    }

    if (reducedMotion) {
      const stillIdx = Math.min(totalFrames - 1, staticFrameIndex || 0);
      loadSingle(stillIdx, () => {
        renderCrisp(stillIdx);
        if (onFirstFrame) onFirstFrame();
      });
      resize();
      window.addEventListener("resize", resize);
      return { setProgress: () => renderCrisp(stillIdx) };
    }

    // Phase 0: First frame immediately for poster & LCP
    loadSingle(0, () => {
      renderCrisp(0);
      if (onFirstFrame) onFirstFrame();
    });

    // Optional deferred sequence streaming so SV-02 never steals Hero LCP bandwidth
    const deferEl = deferElementId ? document.getElementById(deferElementId) : null;
    if (deferEl && "IntersectionObserver" in window) {
      const obs = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            startFullSequenceLoad();
            obs.disconnect();
          }
        },
        { rootMargin: "1500px 0px" }
      );
      obs.observe(deferEl);
    } else {
      startFullSequenceLoad();
    }

    resize();
    window.addEventListener("resize", resize);

    return {
      setProgress(p) {
        if (!sequenceStarted) startFullSequenceLoad();
        const clamped = Math.max(0, Math.min(1, p));
        const nextIdx = Math.round(clamped * (totalFrames - 1));
        if (nextIdx !== currentFrame) {
          renderCrisp(nextIdx);
        }
      },
    };
  }

  /* ------------------------------------------------------------------------
     3. Bind SV-01 (160f) & SV-02 (140f, Deferred) + Living Harmonic Wave + Optional 440Hz Audio
     ------------------------------------------------------------------------ */
  const sv01 = createScrollSequence({
    canvasId: "sv01-canvas",
    folder: "assets/frames/sv01",
    totalFrames: 160,
    staticFrameIndex: 72,
    onFirstFrame: () => setTimeout(dismissVeil, 280),
  });

  const sv02 = createScrollSequence({
    canvasId: "sv02-canvas",
    folder: "assets/frames/sv02",
    totalFrames: 140,
    staticFrameIndex: 70,
    deferElementId: "ingenieria-stage",
  });

  const sv01Bar = document.getElementById("sv01-progress-fill");
  const heroContent = document.getElementById("hero-content");
  const heroClimax = document.getElementById("hero-climax-note");
  const freqValue = document.getElementById("freq-value");
  const freqCents = document.getElementById("freq-cents");
  const freqStatus = document.getElementById("freq-status");
  const wavePath = document.getElementById("tuning-wave-path");
  const harmonicPath = document.getElementById("tuning-wave-harmonic");

  // Opt-in Web Audio API pure A=440Hz acoustic beat reference (muted by default)
  const audioBtn = document.getElementById("audio-ref-toggle");
  const audioLabel = document.getElementById("audio-ref-label");
  let audioCtx = null;
  let oscRef = null;
  let oscTuned = null;
  let masterGain = null;
  let audioActive = false;
  let sv02Progress = reducedMotion ? 1 : 0;
  let sv02InView = false;

  function updateAudioPitch(hz) {
    if (!audioActive || !audioCtx || !oscTuned) return;
    oscTuned.frequency.setTargetAtTime(hz, audioCtx.currentTime, 0.04);
  }

  function setAudioEnabled(enable) {
    if (enable) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioCtor();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.0001;
        masterGain.connect(audioCtx.destination);

        oscRef = audioCtx.createOscillator();
        oscRef.type = "sine";
        oscRef.frequency.value = 440.0;
        const g1 = audioCtx.createGain();
        g1.gain.value = 0.45;
        oscRef.connect(g1).connect(masterGain);

        oscTuned = audioCtx.createOscillator();
        oscTuned.type = "triangle";
        oscTuned.frequency.value = 437.4 + Math.min(1, sv02Progress * 1.08) * 2.6;
        const g2 = audioCtx.createGain();
        g2.gain.value = 0.35;
        oscTuned.connect(g2).connect(masterGain);

        oscRef.start();
        oscTuned.start();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      masterGain.gain.setTargetAtTime(0.06, audioCtx.currentTime, 0.08);
      audioActive = true;
    } else {
      audioActive = false;
      if (audioCtx && masterGain) {
        masterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
      }
    }
    if (audioBtn) {
      audioBtn.classList.toggle("is-active", audioActive);
      audioBtn.setAttribute("aria-pressed", String(audioActive));
    }
    if (audioLabel) {
      audioLabel.textContent = audioActive ? "Referencia 440 Hz: Activa" : "Referencia 440 Hz: Silencio";
    }
  }

  if (audioBtn) {
    audioBtn.addEventListener("click", () => setAudioEnabled(!audioActive));
  }

  function updateTuningReadout(progress) {
    sv02Progress = Math.max(0, Math.min(1, progress));
    const settled = Math.min(1, sv02Progress * 1.08);
    const hzNum = 437.4 + settled * 2.6;
    const centsVal = -10.2 * (1 - settled);
    const isLocked = Math.abs(centsVal) < 0.35;

    if (freqValue) freqValue.textContent = `A = ${isLocked ? "440.0" : hzNum.toFixed(1)} HZ`;
    if (freqCents) {
      freqCents.textContent = isLocked ? "0.0 CT · LOCKED" : `${centsVal.toFixed(1)} CT`;
      freqCents.classList.toggle("is-locked", isLocked);
    }
    if (freqStatus) {
      if (sv02Progress < 0.32) freqStatus.textContent = "Analizando tension de clavijero";
      else if (sv02Progress < 0.84) freqStatus.textContent = "Ajuste fino de torque";
      else freqStatus.textContent = "Estabilidad armonica alcanzada";
    }
    updateAudioPitch(isLocked ? 440.0 : hzNum);
  }

  function renderLivingTuningWave(timeSec) {
    if (!wavePath) return;
    const p = sv02Progress;
    const settled = Math.min(1, p * 1.08);
    const dissonance = Math.max(0, 1 - settled * 1.05);
    const beatSpeed = 1.6 + dissonance * 4.8;
    const amp = 24 * (1 - settled * 0.42);
    const width = 720;
    const midY = 38;
    const pts1 = [];
    const pts2 = [];

    for (let x = 0; x <= width; x += 6) {
      const u = x / width;
      const t = u * Math.PI * 6;
      const env = Math.sin(u * Math.PI);
      const pure1 = Math.sin(t + timeSec * beatSpeed + p * Math.PI * 4);
      const beat = Math.sin(t * 2.38 - timeSec * (beatSpeed * 1.45)) * 0.62 * dissonance;
      const y1 = midY + (pure1 + beat) * amp * env;
      pts1.push(`${x === 0 ? "M" : "L"}${x} ${y1.toFixed(1)}`);

      const pure2 = Math.sin(t * 2.0 - timeSec * (beatSpeed * 1.25)) * 0.52;
      const y2 = midY + (pure2 - beat * 0.45) * amp * env;
      pts2.push(`${x === 0 ? "M" : "L"}${x} ${y2.toFixed(1)}`);
    }
    wavePath.setAttribute("d", pts1.join(" "));
    if (harmonicPath) harmonicPath.setAttribute("d", pts2.join(" "));
  }

  updateTuningReadout(sv02Progress);
  renderLivingTuningWave(0);

  const sv02StageEl = document.getElementById("ingenieria-stage");
  if (sv02StageEl && "IntersectionObserver" in window) {
    const viewObs = new IntersectionObserver(
      (entries) => {
        sv02InView = entries.some((e) => e.isIntersecting);
        if (!sv02InView && audioActive) setAudioEnabled(false);
      },
      { threshold: 0.05 }
    );
    viewObs.observe(sv02StageEl);
  }

  if (hasGSAP && !reducedMotion) {
    // Living SVG standing wave while SV-02 is visible on screen
    gsap.ticker.add((time) => {
      if (sv02InView) {
        renderLivingTuningWave(time);
      }
    });

    // Responsive ScrollTrigger lifecycle via gsap.matchMedia()
    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: "(min-width: 900px)",
        isMobile: "(max-width: 899px)",
      },
      (context) => {
        const { isDesktop } = context.conditions;

        // SV-01 Hero Pinned Scrub (direct scrub: true synced to Lenis — zero triple lag)
        if (sv01) {
          ScrollTrigger.create({
            trigger: "#obertura",
            start: "top top",
            end: isDesktop ? "+=220%" : "+=130%",
            pin: true,
            scrub: true,
            onUpdate: (self) => {
              const p = self.progress;
              sv01.setProgress(p);
              if (sv01Bar) sv01Bar.style.width = `${(p * 100).toFixed(1)}%`;

              if (heroContent && heroClimax) {
                if (isDesktop) {
                  const fadeOut = Math.max(0, Math.min(1, (p - 0.26) / 0.24));
                  heroContent.style.opacity = String(1 - fadeOut * 0.9);
                  heroContent.style.transform = `translateY(${(-fadeOut * 28).toFixed(1)}px)`;
                  heroContent.style.pointerEvents = fadeOut > 0.65 ? "none" : "auto";

                  const climaxIn = Math.max(0, Math.min(1, (p - 0.44) / 0.16));
                  const climaxOut = Math.max(0, Math.min(1, (p - 0.86) / 0.14));
                  const climaxAlpha = climaxIn * (1 - climaxOut);
                  heroClimax.style.opacity = String(climaxAlpha.toFixed(3));
                  heroClimax.style.transform = `translateY(${((1 - climaxIn) * 18 - climaxOut * 14).toFixed(1)}px)`;
                } else {
                  heroContent.style.opacity = "1";
                  heroContent.style.transform = "none";
                  heroContent.style.pointerEvents = "auto";
                  heroClimax.style.opacity = "0";
                }
              }
            },
          });
        }

        // SV-02 Engineering 440 Hz Pinned Scrub (direct scrub: true)
        if (sv02) {
          ScrollTrigger.create({
            trigger: "#ingenieria-stage",
            start: "top top",
            end: isDesktop ? "+=190%" : "+=115%",
            pin: true,
            scrub: true,
            onUpdate: (self) => {
              sv02.setProgress(self.progress);
              updateTuningReadout(self.progress);
              renderLivingTuningWave(gsap.ticker.time);
            },
          });
        }

        // SV-03 Harmonic 2:3 Curtain Transition (Asymmetric octave cadence Ebony -> Ivory)
        const curtainCols = gsap.utils.toArray(".curtain-col:not(.is-gap)");
        if (curtainCols.length) {
          const delays = [0, 0.1, 0.26, 0.34, 0.42];
          const tlCurtain = gsap.timeline({
            scrollTrigger: {
              trigger: "#curtain-23",
              start: "top 95%",
              end: "bottom 42%",
              scrub: true,
            },
          });
          curtainCols.forEach((col, i) => {
            tlCurtain.to(col, { scaleY: 1, duration: 0.58, ease: "power2.out" }, delays[i] || 0);
          });
        }
      }
    );

    // Subtle Parallax + Editorial Clip-Path Reveal on real B&W photos
    gsap.utils.toArray(".photo-frame").forEach((frameEl) => {
      gsap.from(frameEl, {
        clipPath: "inset(0 0 18% 0)",
        opacity: 0.15,
        duration: 0.95,
        ease: "expo.out",
        scrollTrigger: {
          trigger: frameEl,
          start: "top 88%",
          once: true,
        },
      });
    });

    gsap.utils.toArray(".parallax-photo img").forEach((img, idx) => {
      gsap.to(img, {
        yPercent: idx % 2 === 0 ? -7 : -11,
        ease: "none",
        scrollTrigger: {
          trigger: img.closest(".photo-frame"),
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    });

    // Editorial clip-path reveal on Movement headings
    gsap.utils.toArray(".reveal-up").forEach((el) => {
      gsap.from(el, {
        clipPath: "inset(0 0 100% 0)",
        y: 26,
        duration: 0.9,
        ease: "expo.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true,
        },
      });
    });

    // Staggered entrance on Services Gallery Index
    const srvRows = gsap.utils.toArray(".service-item-btn");
    if (srvRows.length) {
      gsap.from(srvRows, {
        opacity: 0,
        y: 16,
        stagger: 0.065,
        duration: 0.65,
        ease: "expo.out",
        scrollTrigger: {
          trigger: ".services-index",
          start: "top 85%",
          once: true,
        },
      });
    }

    // Staggered entrance on Class Modalities
    gsap.utils.toArray(".modality-row").forEach((card) => {
      gsap.from(card, {
        opacity: 0,
        y: 24,
        duration: 0.8,
        ease: "expo.out",
        scrollTrigger: {
          trigger: card,
          start: "top 86%",
          once: true,
        },
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. Adaptive Header & Octave 2:3 Rail State Observer
     ------------------------------------------------------------------------ */
  const header = document.getElementById("site-header");
  const rail = document.getElementById("octave-rail");
  const railButtons = rail ? Array.from(rail.querySelectorAll("button")) : [];
  const themedSections = Array.from(document.querySelectorAll("[data-nav-theme]"));

  function updateNavChrome() {
    let current = themedSections[0];
    for (const sec of themedSections) {
      if (sec.getBoundingClientRect().top <= 44) {
        current = sec;
      }
    }
    if (!current) return;
    const isIvory = current.getAttribute("data-nav-theme") === "ivory";
    const actIndex = Number(current.getAttribute("data-act") || 0);

    if (header) header.classList.toggle("is-ivory", isIvory);
    if (rail) rail.classList.toggle("is-ivory", isIvory);
    railButtons.forEach((btn, i) => btn.classList.toggle("is-active", i === actIndex));
  }

  window.addEventListener("scroll", updateNavChrome, { passive: true });
  if (lenis) lenis.on("scroll", updateNavChrome);
  updateNavChrome();

  /* ------------------------------------------------------------------------
     5. Movement I Manifesto Tabs
     ------------------------------------------------------------------------ */
  const manifestoTexts = {
    cadenza:
      "En Cadenza Pianos MX unimos la ingenieria del instrumento con el arte de interpretarlo. Nuestro compromiso es ofrecer soluciones integrales para el piano: desde afinacion de precision, regulacion y venta de refacciones, hasta formacion pianistica personalizada en un entorno profesional y de confianza, respaldados por formacion academica superior y anos de experiencia en taller, concierto y aula.",
    mision:
      "Brindar servicios tecnicos de alta precision y ensenanza pianistica de excelencia en Mexico, garantizando que cada instrumento alcance su maximo potencial sonoro y mecanico, y que cada alumno desarrolle una tecnica solida y consciente.",
    vision:
      "Consolidarnos como un referente de confianza para pianistas, instituciones educativas y coleccionistas que buscan rigor profesional, honestidad diagnostica y pasion genuina por el piano.",
  };

  const manifestoCopy = document.getElementById("manifesto-copy");
  document.querySelectorAll("[data-tab-key]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-tab-key");
      document.querySelectorAll("[data-tab-key]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      if (manifestoCopy) manifestoCopy.textContent = manifestoTexts[key] || "";
    });
  });

  /* ------------------------------------------------------------------------
     6. Movement II Editorial Service Drawer
     ------------------------------------------------------------------------ */
  const SERVICES = {
    "01": {
      code: "SERVICIO 01 · MANTENIMIENTO PERIODICO",
      topic: "afinacion",
      title: "Afinacion de Precision",
      quote: "Estabilidad tonal y pureza armonica a 440 Hz.",
      desc: "Servicio profesional para pianos verticales y de cola mediante analisis acustico digital y ajuste fino a oido. Incluye evaluacion del estado del clavijero y ajuste de tono (pitch raise) en instrumentos que llevan anos sin mantenimiento.",
      img: "../assets/photography/edited/ph-06-llave-clavijero.webp",
      caption: "Llave de afinacion en clavijero · Ajuste fino a A = 440 Hz",
      items: [
        "Afinacion de concierto (A = 440 Hz)",
        "Subida de tono (Pitch Raise) cuando es necesaria",
        "Limpieza basica de teclado y revision de pedales",
        "Atencion a hogares, salas de estudio e instituciones",
      ],
      filterNote: null,
      cta: "Agendar afinacion",
    },
    "02": {
      code: "SERVICIO 02 · INGENIERIA Y TALLER",
      topic: "regulacion",
      title: "Regulacion y Reparacion",
      quote: "Recupera la respuesta, velocidad y control tactil de tu piano.",
      desc: "Ajuste milimetrico de las miles de piezas de la maquinaria para que cada tecla responda con uniformidad y precision. Solucion de fallas mecanicas, teclas pegadas, ruidos extranos, reemplazo de fieltros y reparacion de sistemas de pedales.",
      img: "../assets/photography/edited/ph-05-mecanica-escape.webp",
      caption: "Mecanismo de doble escape y martinete de piano de cola",
      items: [
        "Regulacion completa de maquinaria vertical y de cola",
        "Nivelacion de teclado y ajuste de escapes y apagadores",
        "Reemplazo de fieltros, ejes, bridas y cuerdas rotas",
        "Mantenimiento preventivo para pianos acusticos y digitales",
      ],
      filterNote: null,
      cta: "Solicitar diagnostico",
    },
    "03": {
      code: "SERVICIO 03 · ASESORIA DE INVERSION",
      topic: "precompra",
      title: "Inspeccion Pre-Compra",
      quote: "Compra un piano usado con total certeza tecnica y financiera.",
      desc: "Antes de cerrar la compra de un piano acustico o digital seminuevo, realizo una revision exhaustiva de sus componentes criticos para detectar danos ocultos y evitar reparaciones costosas.",
      img: "../assets/photography/edited/ph-07-arpa-vertical-abierto.webp",
      caption: "Inspeccion estructural de arpa, tabla armonica y clavijero",
      items: [
        "Revision de tabla armonica, puentes y arpa",
        "Medicion de torque y agarre real de clavijas de afinacion",
        "Evaluacion de desgaste en martinetes y maquinaria",
        "Reporte escrito con presupuesto de reparacion para negociar precio",
      ],
      filterNote: null,
      cta: "Cotizar inspeccion",
    },
    "04": {
      code: "SERVICIO 04 · SUMINISTROS Y ACCESORIOS",
      topic: "refacciones",
      title: "Refacciones y Cuidado del Piano",
      quote: "Componentes originales, herramientas e insumos profesionales.",
      desc: "Suministro de refacciones de importacion y productos especializados para tecnicos, instituciones y propietarios que buscan conservar su instrumento en condiciones optimas de humedad y limpieza.",
      img: "../assets/photography/edited/ph-08-martinetes-renner.webp",
      caption: "Martinetes alemanes Renner y control profesional de humedad",
      items: [
        "Refacciones, fieltros, cuerdas y herrajes especializados",
        "Sistemas de control de humedad (Dampp-Chaser)",
        "Productos profesionales de limpieza y lubricacion segura",
        "Asesoria para pedidos especiales bajo medida",
      ],
      filterNote: null,
      cta: "Consultar catalogo o cotizar",
    },
    "05": {
      code: "SERVICIO 05 · ELECTRONICA Y MECANICA DIGITAL",
      topic: "digital",
      title: "Mantenimiento de Pianos Digitales",
      quote: "Recupera la sensibilidad tactil, limpieza interna y respuesta original de tu teclado.",
      desc: "Servicio especializado para pianos digitales de escenario y de mueble (Yamaha, Kawai, Roland, Casio, Korg, entre otros). Solucionamos fallas comunes por desgaste, polvo o derrames devolviendo dinamica y respuesta uniforme.",
      img: "../assets/photography/edited/ph-09-piano-digital-interno.webp",
      caption: "Limpieza interna de contactos, gomas conductoras y mecanica digital",
      items: [
        "Limpieza profunda de contactos y gomas conductoras (rubber strips)",
        "Solucion de teclas sin sonido, con volumen desbalanceado o ruidosas",
        "Lubricacion especializada y cambio de fieltros de amortiguacion",
        "Reparacion de botoneras, pedaleras y puertos de conexion",
      ],
      filterNote:
        "Alcance tecnico: atendemos modelos de gama estudio y profesional (Yamaha serie P, Arius, Clavinova; Kawai CN/CA; Roland FP/HP; Casio Privia/Celviano). Indicanos marca, modelo y falla para darte un pre-diagnostico.",
      cta: "Cotizar servicio digital",
    },
  };

  const backdrop = document.getElementById("overlay-backdrop");
  const drawer = document.getElementById("service-drawer");
  const drawerClose = document.getElementById("drawer-close");
  const drawerCode = document.getElementById("drawer-code");
  const drawerImg = document.getElementById("drawer-img");
  const drawerCaption = document.getElementById("drawer-caption");
  const drawerTitle = document.getElementById("drawer-title");
  const drawerQuote = document.getElementById("drawer-quote");
  const drawerDesc = document.getElementById("drawer-desc");
  const drawerList = document.getElementById("drawer-list");
  const drawerFilter = document.getElementById("drawer-filter");
  const drawerActionBtn = document.getElementById("drawer-action-btn");

  const modal = document.getElementById("contact-modal");
  const modalClose = document.getElementById("modal-close");
  const topicSelect = document.getElementById("contact-topic");
  const detailsInput = document.getElementById("contact-details");
  const waPreview = document.getElementById("wa-preview-box");
  const copyWaBtn = document.getElementById("copy-wa-btn");
  const openWaLink = document.getElementById("open-wa-link");

  let activeServiceTopic = "afinacion";

  function lockBody(locked) {
    document.body.style.overflow = locked ? "hidden" : "";
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
  }

  function closeAllOverlays() {
    if (drawer) {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (modal) {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
    }
    if (backdrop) backdrop.hidden = true;
    lockBody(false);
  }

  function openService(id) {
    const s = SERVICES[id];
    if (!s || !drawer) return;
    activeServiceTopic = s.topic;
    drawerCode.textContent = s.code;
    drawerImg.src = s.img;
    drawerImg.alt = s.caption;
    drawerCaption.textContent = s.caption;
    drawerTitle.textContent = s.title;
    drawerQuote.textContent = s.quote;
    drawerDesc.textContent = s.desc;
    drawerList.innerHTML = s.items.map((item) => `<li>${item}</li>`).join("");
    if (s.filterNote) {
      drawerFilter.textContent = s.filterNote;
      drawerFilter.hidden = false;
    } else {
      drawerFilter.hidden = true;
    }
    drawerActionBtn.textContent = s.cta;

    backdrop.hidden = false;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    lockBody(true);
    drawerClose.focus();
  }

  document.querySelectorAll("[data-service-id]").forEach((btn) => {
    btn.addEventListener("click", () => openService(btn.getAttribute("data-service-id")));
  });

  if (drawerClose) drawerClose.addEventListener("click", closeAllOverlays);

  /* ------------------------------------------------------------------------
     7. Quick Contact / WhatsApp Prefill Modal
     ------------------------------------------------------------------------ */
  const WA_TEMPLATES = {
    afinacion: "Hola Horacio, deseo agendar una afinacion de precision (A = 440 Hz) para mi piano.",
    regulacion: "Hola Horacio, solicito un diagnostico de regulacion o reparacion mecanica para mi piano.",
    precompra: "Hola Horacio, quiero cotizar una inspeccion pre-compra con dictamen escrito.",
    refacciones: "Hola Horacio, deseo cotizar refacciones o sistema de control de humedad Dampp-Chaser.",
    digital: "Hola Horacio, solicito pre-diagnostico para piano digital (gama estudio/profesional).",
    institucional: "Hola Horacio, represento a una institucion y deseo informacion sobre mantenimiento preventivo anual y facturacion.",
    "clase-estudio": "Hola Horacio, quiero reservar mi clase muestra gratis de 30 min en tu estudio privado en Agricola Pantitlan.",
    "clase-online": "Hola Horacio, quiero agendar clases de piano en linea multicamara.",
    "clase-domicilio": "Hola Horacio, quiero consultar cobertura y cotizacion para clases de piano a domicilio en CDMX.",
  };

  function updateWaMessage() {
    if (!topicSelect || !waPreview) return;
    const base = WA_TEMPLATES[topicSelect.value] || WA_TEMPLATES.afinacion;
    const extra = detailsInput && detailsInput.value.trim() ? ` Detalles: ${detailsInput.value.trim()}.` : "";
    const full = base + extra;
    waPreview.textContent = full;
    if (openWaLink) {
      openWaLink.href = `https://wa.me/?text=${encodeURIComponent(full)}`;
    }
  }

  function openContactModal(topicKey) {
    if (drawer && drawer.classList.contains("is-open")) {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (topicSelect && topicKey && WA_TEMPLATES[topicKey]) {
      topicSelect.value = topicKey;
    }
    updateWaMessage();
    if (backdrop) backdrop.hidden = false;
    if (modal) {
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
    }
    lockBody(true);
    if (modalClose) modalClose.focus();
  }

  if (drawerActionBtn) {
    drawerActionBtn.addEventListener("click", () => openContactModal(activeServiceTopic));
  }

  document.querySelectorAll("[data-open-contact]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mobilePanel = document.getElementById("mobile-nav-panel");
      if (mobilePanel && !mobilePanel.hidden) {
        mobilePanel.hidden = true;
        const mBtn = document.getElementById("mobile-menu-btn");
        if (mBtn) mBtn.setAttribute("aria-expanded", "false");
      }
      openContactModal(btn.getAttribute("data-open-contact"));
    });
  });

  if (topicSelect) topicSelect.addEventListener("change", updateWaMessage);
  if (detailsInput) detailsInput.addEventListener("input", updateWaMessage);
  if (modalClose) modalClose.addEventListener("click", closeAllOverlays);
  if (backdrop) backdrop.addEventListener("click", closeAllOverlays);

  if (copyWaBtn) {
    copyWaBtn.addEventListener("click", async () => {
      const text = waPreview ? waPreview.textContent : "";
      try {
        await navigator.clipboard.writeText(text);
        copyWaBtn.textContent = "Mensaje copiado";
      } catch (_) {
        copyWaBtn.textContent = "Listo para enviar";
      }
      setTimeout(() => {
        copyWaBtn.textContent = "Copiar mensaje";
      }, 1600);
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllOverlays();
  });

  /* ------------------------------------------------------------------------
     8. FAQ Accordion & Mobile Menu
     ------------------------------------------------------------------------ */
  document.querySelectorAll(".faq-trigger").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".faq-row");
      const open = row.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  const mobileBtn = document.getElementById("mobile-menu-btn");
  const mobilePanel = document.getElementById("mobile-nav-panel");
  if (mobileBtn && mobilePanel) {
    mobileBtn.addEventListener("click", () => {
      const open = mobilePanel.hidden;
      mobilePanel.hidden = !open;
      mobileBtn.setAttribute("aria-expanded", String(open));
      lockBody(open);
    });
    mobilePanel.querySelectorAll("[data-mobile-link]").forEach((a) => {
      a.addEventListener("click", () => {
        mobilePanel.hidden = true;
        mobileBtn.setAttribute("aria-expanded", "false");
        lockBody(false);
      });
    });
  }
})();
