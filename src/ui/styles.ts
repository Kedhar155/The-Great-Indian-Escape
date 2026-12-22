/**
 * PERMISSION DENIED — THE GREAT INDIAN ESCAPE
 * Domestic Espionage Design System & Unified Motion Stylesheet (P3)
 *
 * Strictly zero remote runtime dependencies. GPU-composited transform/opacity
 * animations, semantic Domestic Espionage color system, responsive desktop viewports
 * (1280x720, 1366x768, 1920x1080+), high-contrast accessibility, and reduced-motion support.
 */

export const PD_STYLE_ATTR = 'data-pd-ui-styles';

export const PD_CSS = `
:root {
  --pd-charcoal: #101112;
  --pd-charcoal-deep: #0b0c0d;
  --pd-surface: rgba(16, 17, 18, 0.90);
  --pd-surface-solid: #151618;
  --pd-surface-warm: rgba(24, 21, 20, 0.93);
  --pd-ivory: #F1E6D0;
  --pd-ivory-dim: rgba(241, 230, 208, 0.74);
  --pd-ivory-faint: rgba(241, 230, 208, 0.45);
  --pd-brass: #C4A16A;
  --pd-brass-line: rgba(196, 161, 106, 0.42);
  --pd-amber: #E49A42;
  --pd-vermilion: #D54437;
  --pd-teal: #57978B;
  --pd-maroon: #541E25;
  --pd-terracotta: #A65D43;

  --pd-font-display: 'Bahnschrift', 'Oswald', 'Arial Narrow', 'Franklin Gothic Medium', sans-serif;
  --pd-font-body: 'Segoe UI', system-ui, -apple-system, sans-serif;
  --pd-font-mono: 'Cascadia Mono', 'Consolas', ui-monospace, monospace;

  /* Unified Motion System (Section 18) */
  --pd-t-btn: 95ms;
  --pd-t-hud: 175ms;
  --pd-t-toast: 230ms;
  --pd-t-dialog: 270ms;
  --pd-t-screen: 440ms;
  --pd-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --pd-ease-tap: cubic-bezier(0.34, 1.2, 0.64, 1);
}

.pd-root,
.pd-root *,
.pd-root *::before,
.pd-root *::after {
  box-sizing: border-box;
}

.pd-root {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  pointer-events: none;
  user-select: none;
  font-family: var(--pd-font-body);
  color: var(--pd-ivory);
  z-index: 20;
  -webkit-font-smoothing: antialiased;
}

.pd-root [hidden] {
  display: none !important;
}

/* Subtle film grain texture overlay (static SVG noise, zero layout/repaint cost) */
.pd-grain {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0.038;
  z-index: 90;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E");
}

/* Interactive controls */
.pd-btn {
  pointer-events: auto;
  appearance: none;
  border: 1px solid var(--pd-brass-line);
  background: var(--pd-surface-solid);
  color: var(--pd-ivory);
  font-family: var(--pd-font-display);
  font-size: 0.95rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  padding: 0.62rem 1.15rem;
  border-radius: 3px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  transition:
    transform var(--pd-t-btn) var(--pd-ease-tap),
    background-color var(--pd-t-btn) ease,
    border-color var(--pd-t-btn) ease,
    color var(--pd-t-btn) ease;
}

.pd-btn:hover:not(:disabled) {
  background: #1e2023;
  border-color: var(--pd-amber);
  transform: translateY(-1px);
}

.pd-btn:active:not(:disabled) {
  transform: translateY(1px) scale(0.985);
}

.pd-btn:focus-visible {
  outline: 2px solid var(--pd-amber);
  outline-offset: 2px;
}

.pd-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pd-btn--primary {
  background: linear-gradient(180deg, #64232b 0%, #4b1920 100%);
  border-color: var(--pd-vermilion);
  color: var(--pd-ivory);
}

.pd-btn--primary:hover:not(:disabled) {
  background: linear-gradient(180deg, #7a2a34 0%, #591d25 100%);
  border-color: var(--pd-ivory);
}

.pd-btn--teal {
  background: #19312d;
  border-color: var(--pd-teal);
}

.pd-btn--teal:hover:not(:disabled) {
  background: #21403b;
  border-color: var(--pd-ivory);
}

.pd-icon-btn {
  pointer-events: auto;
  width: 38px;
  height: 38px;
  padding: 6px;
  border-radius: 3px;
  border: 1px solid var(--pd-brass-line);
  background: var(--pd-surface);
  color: var(--pd-ivory);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: transform var(--pd-t-btn) ease, border-color var(--pd-t-btn) ease, background-color var(--pd-t-btn) ease;
}

.pd-icon-btn:hover {
  border-color: var(--pd-amber);
  background: #202226;
}

.pd-icon-btn:active {
  transform: scale(0.95);
}

.pd-icon-btn:focus-visible {
  outline: 2px solid var(--pd-amber);
  outline-offset: 2px;
}

.pd-icon-btn img {
  width: 22px;
  height: 22px;
  display: block;
}

/* =========================================================================
   1. TITLE SCREEN — 5:30 PM TAMIL HOUSEHOLD
   ========================================================================= */
.pd-title-screen {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: var(--pd-charcoal-deep);
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  overflow: hidden;
  z-index: 40;
}

.pd-title-bg-wrap {
  position: absolute;
  inset: -2%;
  pointer-events: none;
  transition: transform 280ms ease-out;
}

.pd-title-bg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center center;
  filter: contrast(1.03) saturate(0.98);
}

/* Diagonal evening sunbeam & subtle rotating ceiling fan shadow */
.pd-title-sunbeam {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(90deg, rgba(12, 13, 14, 0.93) 0%, rgba(16, 17, 18, 0.80) 38%, rgba(16, 17, 18, 0.25) 68%, rgba(16, 17, 18, 0.52) 100%),
    radial-gradient(ellipse at 18% 36%, rgba(228, 154, 66, 0.16) 0%, transparent 55%);
}

.pd-title-fan-shadow {
  position: absolute;
  top: -110px;
  right: 18%;
  width: 440px;
  height: 440px;
  pointer-events: none;
  opacity: 0.17;
  animation: pd-fan-spin 5.5s linear infinite;
}

@keyframes pd-fan-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.pd-title-dust {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.pd-mote {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(241, 230, 208, 0.45);
  animation: pd-mote-drift 9s ease-in-out infinite alternate;
}

@keyframes pd-mote-drift {
  from { transform: translate3d(0, 0, 0); opacity: 0.18; }
  to { transform: translate3d(18px, -22px, 0); opacity: 0.55; }
}

.pd-title-content {
  position: relative;
  z-index: 4;
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: clamp(1.5rem, 4vh, 3.2rem) clamp(1.75rem, 4.5vw, 4.5rem);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.pd-title-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.pd-dossier-tag {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--pd-font-mono);
  font-size: 0.76rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--pd-brass);
  padding: 0.32rem 0.7rem;
  border-left: 2px solid var(--pd-vermilion);
  background: rgba(16, 17, 18, 0.72);
}

.pd-title-top-actions {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.pd-title-main {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: clamp(1rem, 2.4vh, 1.85rem);
  max-width: 650px;
  margin: auto 0;
}

.pd-title-logo {
  width: min(560px, 84vw);
  height: auto;
  display: block;
  filter: drop-shadow(0 10px 24px rgba(0, 0, 0, 0.65));
  animation: pd-title-reveal 520ms var(--pd-ease-out) both;
}

@keyframes pd-title-reveal {
  from { opacity: 0; transform: translateY(10px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.pd-title-logline {
  margin: 0;
  font-size: clamp(0.95rem, 1.25vw, 1.08rem);
  line-height: 1.5;
  color: var(--pd-ivory-dim);
  max-width: 48ch;
  border-left: 2px solid var(--pd-brass-line);
  padding-left: 0.9rem;
}

/* Live Phone Preview Strip on Title Screen */
.pd-phone-teaser {
  display: flex;
  align-items: center;
  gap: 0.85rem;
  background: rgba(18, 20, 22, 0.88);
  border: 1px solid rgba(196, 161, 106, 0.36);
  border-left: 3px solid var(--pd-amber);
  padding: 0.62rem 0.95rem;
  border-radius: 4px;
  max-width: 460px;
}

.pd-phone-meta {
  font-family: var(--pd-font-mono);
  font-size: 0.7rem;
  color: var(--pd-amber);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  margin-bottom: 0.18rem;
}

.pd-phone-msg {
  font-size: 0.88rem;
  color: var(--pd-ivory);
  line-height: 1.35;
}

.pd-phone-msg strong {
  color: var(--pd-teal);
}

/* Game Title Menu Options */
.pd-menu-nav {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  width: min(320px, 82vw);
}

.pd-menu-item {
  pointer-events: auto;
  position: relative;
  width: 100%;
  text-align: left;
  padding: 0.78rem 1.15rem 0.78rem 2.1rem;
  background: rgba(16, 17, 18, 0.84);
  border: 1px solid rgba(196, 161, 106, 0.34);
  border-radius: 3px;
  color: var(--pd-ivory);
  font-family: var(--pd-font-display);
  font-size: 1.12rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  transition:
    transform var(--pd-t-btn) var(--pd-ease-out),
    border-color var(--pd-t-btn) ease,
    background-color var(--pd-t-btn) ease;
}

.pd-menu-item::before {
  content: '▸';
  position: absolute;
  left: 0.82rem;
  color: var(--pd-amber);
  opacity: 0;
  transform: translateX(-5px);
  transition: opacity var(--pd-t-btn) ease, transform var(--pd-t-btn) ease;
}

.pd-menu-item:hover,
.pd-menu-item:focus-visible,
.pd-menu-item[data-selected="true"] {
  background: rgba(84, 30, 37, 0.78);
  border-color: var(--pd-amber);
  transform: translateX(5px);
  outline: none;
}

.pd-menu-item:focus-visible {
  box-shadow: 0 0 0 2px var(--pd-amber);
}

.pd-menu-item:hover::before,
.pd-menu-item:focus-visible::before,
.pd-menu-item[data-selected="true"]::before {
  opacity: 1;
  transform: translateX(0);
}

.pd-menu-item:active {
  transform: translateX(3px) scale(0.99);
}

.pd-menu-hint {
  font-family: var(--pd-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  color: var(--pd-brass);
  font-weight: 400;
}

.pd-title-footer {
  background: #100e13dc;
  padding: 8px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem;
  font-family: var(--pd-font-mono);
  font-size: 0.73rem;
  color: var(--pd-ivory);
  letter-spacing: 0.08em;
}

.pd-kbd-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.85rem;
}

.pd-kbd {
  display: inline-block;
  padding: 0.1rem 0.42rem;
  border-radius: 3px;
  border: 1px solid var(--pd-brass-line);
  background: rgba(24, 25, 28, 0.92);
  color: var(--pd-ivory);
  font-family: var(--pd-font-mono);
  font-size: 0.72rem;
  font-weight: 700;
}

/* =========================================================================
   2. OPENING STORY SEQUENCE (SATURDAY 5:30 PM PHONE OPENER)
   ========================================================================= */
.pd-opening-overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: radial-gradient(circle at 50% 42%, #191718 0%, #0c0d0e 85%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  z-index: 55;
  animation: pd-fade-in 280ms ease-out both;
}

@keyframes pd-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.pd-opening-card {
  width: min(520px, 92vw);
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.pd-opening-time {
  font-family: var(--pd-font-mono);
  font-size: 0.82rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--pd-brass);
  text-align: center;
}

.pd-phone-screen {
  background: #141619;
  border: 1px solid rgba(196, 161, 106, 0.48);
  border-radius: 12px;
  padding: 1.1rem 1.25rem;
  position: relative;
  overflow: hidden;
  animation: pd-phone-buzz 380ms ease-in-out 1;
}

@keyframes pd-phone-buzz {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-3px) rotate(-0.4deg); }
  40% { transform: translateX(3px) rotate(0.4deg); }
  60% { transform: translateX(-2px); }
  80% { transform: translateX(2px); }
}

.pd-phone-statusbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-family: var(--pd-font-mono);
  font-size: 0.72rem;
  color: var(--pd-ivory-faint);
  padding-bottom: 0.65rem;
  margin-bottom: 0.8rem;
  border-bottom: 1px solid rgba(241, 230, 208, 0.1);
}

.pd-battery-low {
  color: var(--pd-vermilion);
  font-weight: 700;
}

.pd-chat-bubble {
  padding: 0.62rem 0.85rem;
  border-radius: 8px;
  max-width: 86%;
  font-size: 0.96rem;
  line-height: 1.4;
  margin-bottom: 0.65rem;
}

.pd-chat-bubble--arjun {
  background: #1e2428;
  border-left: 3px solid var(--pd-amber);
  color: var(--pd-ivory);
}

.pd-chat-sender {
  display: block;
  font-family: var(--pd-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pd-amber);
  margin-bottom: 0.2rem;
}

.pd-chat-bubble--player {
  margin-left: auto;
  background: #182e2a;
  border-right: 3px solid var(--pd-teal);
  color: var(--pd-ivory);
  animation: pd-slide-up 240ms var(--pd-ease-out) 260ms both;
}

@keyframes pd-slide-up {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.pd-opening-mission {
  text-align: center;
  padding: 0.85rem 1rem;
  border-top: 1px solid var(--pd-brass-line);
  border-bottom: 1px solid var(--pd-brass-line);
  background: rgba(84, 30, 37, 0.26);
  animation: pd-slide-up 280ms var(--pd-ease-out) 520ms both;
}

.pd-opening-mission-label {
  font-family: var(--pd-font-mono);
  font-size: 0.7rem;
  letter-spacing: 0.2em;
  color: var(--pd-amber);
  text-transform: uppercase;
}

.pd-opening-mission-goal {
  margin-top: 0.28rem;
  font-family: var(--pd-font-display);
  font-size: 1.24rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--pd-ivory);
}

.pd-opening-actions {
  display: flex;
  justify-content: center;
  margin-top: 0.25rem;
}

/* =========================================================================
   3. GAMEPLAY HUD — TACTICAL PERIMETER (WORLD REMAINS CENTRE STAGE)
   ========================================================================= */
.pd-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 25;
}

/* Suspicion-driven peripheral vignette */
.pd-vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 380ms ease;
  background: radial-gradient(circle at 50% 50%, transparent 56%, rgba(84, 30, 37, 0.42) 88%, rgba(213, 68, 55, 0.36) 100%);
}

.pd-hud[data-band="investigating"] .pd-vignette {
  opacity: 0.28;
}

.pd-hud[data-band="high"] .pd-vignette {
  opacity: 0.62;
}

.pd-hud[data-band="critical"] .pd-vignette {
  opacity: 0.92;
  animation: pd-critical-breathe 1.35s ease-in-out infinite alternate;
}

@keyframes pd-critical-breathe {
  from { opacity: 0.72; }
  to { opacity: 0.98; }
}

/* World-space projected acoustic shockwave ring layer */
.pd-world-fx {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.pd-sound-ring {
  position: absolute;
  transform: translate(-50%, -50%) scale(0.18);
  border-radius: 50%;
  border: 2.5px solid var(--pd-amber);
  box-shadow: inset 0 0 18px rgba(213, 68, 55, 0.32);
  opacity: 0.92;
  animation: pd-ring-expand 920ms var(--pd-ease-out) forwards;
}

.pd-sound-ring--clatter {
  border-color: var(--pd-vermilion);
  border-width: 3px;
}

@keyframes pd-ring-expand {
  0% { transform: translate(-50%, -50%) scale(0.16); opacity: 0.95; }
  75% { opacity: 0.55; }
  100% { transform: translate(-50%, -50%) scale(1); opacity: 0; }
}

/* Top HUD Row */
.pd-hud-top {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  display: grid;
  grid-template-columns: minmax(210px, 1fr) auto minmax(210px, 1fr);
  align-items: start;
  gap: 12px;
}

/* Upper Left: Mission Objective */
.pd-objective-box {
  justify-self: start;
  max-width: min(360px, 34vw);
  background: var(--pd-surface);
  border-left: 3px solid var(--pd-brass);
  border-top: 1px solid rgba(196, 161, 106, 0.28);
  border-right: 1px solid rgba(196, 161, 106, 0.2);
  border-bottom: 1px solid rgba(196, 161, 106, 0.28);
  padding: 0.5rem 0.82rem;
  border-radius: 0 3px 3px 0;
}

.pd-micro-label {
  font-family: var(--pd-font-mono);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--pd-brass);
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.pd-objective-text {
  margin-top: 0.2rem;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pd-ivory);
  overflow-wrap: anywhere;
}

/* Upper Centre: The Deadline */
.pd-deadline-box {
  justify-self: center;
  background: var(--pd-surface);
  border: 1px solid var(--pd-brass-line);
  border-top: 2px solid var(--pd-brass);
  padding: 0.42rem 1.05rem 0.48rem;
  border-radius: 3px;
  text-align: center;
  min-width: 176px;
  transition: border-color var(--pd-t-hud) ease, transform var(--pd-t-hud) ease;
}

.pd-deadline-fictional {
  font-family: var(--pd-font-display);
  font-size: 1.28rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--pd-ivory);
  line-height: 1.05;
}

.pd-deadline-sub {
  margin-top: 0.18rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  font-family: var(--pd-font-mono);
  font-size: 0.74rem;
  color: var(--pd-brass);
}

.pd-deadline-real {
  color: var(--pd-ivory);
  font-weight: 700;
}

.pd-deadline-box[data-urgency="warn"] {
  border-top-color: var(--pd-amber);
}

.pd-deadline-box[data-urgency="urgent"] {
  border-color: var(--pd-amber);
  border-top-width: 3px;
}

.pd-deadline-box[data-urgency="urgent"] .pd-deadline-real {
  color: var(--pd-amber);
}

.pd-deadline-box[data-urgency="critical"] {
  border-color: var(--pd-vermilion);
  background: rgba(44, 16, 20, 0.92);
  animation: pd-clock-pulse 1s ease-in-out infinite;
}

.pd-deadline-box[data-urgency="critical"] .pd-deadline-fictional,
.pd-deadline-box[data-urgency="critical"] .pd-deadline-real {
  color: var(--pd-vermilion);
}

@keyframes pd-clock-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.03); }
}

/* Upper Right: Cash, Permission Status & Controls */
.pd-status-cluster {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.pd-cash-pill {
  position: relative;
  background: var(--pd-surface);
  border: 1px solid var(--pd-brass-line);
  padding: 0.44rem 0.78rem;
  border-radius: 3px;
  font-family: var(--pd-font-mono);
  font-size: 0.96rem;
  font-weight: 700;
  color: var(--pd-ivory);
  display: flex;
  align-items: center;
  gap: 0.35rem;
  transition: color var(--pd-t-hud) ease, border-color var(--pd-t-hud) ease;
}

.pd-cash-pill[data-flash="spend"] {
  color: var(--pd-amber);
  border-color: var(--pd-amber);
}

.pd-cash-pill[data-flash="gain"] {
  color: var(--pd-teal);
  border-color: var(--pd-teal);
}

.pd-cash-delta {
  position: absolute;
  top: 100%;
  right: 4px;
  margin-top: 4px;
  padding: 0.12rem 0.42rem;
  border-radius: 2px;
  font-family: var(--pd-font-mono);
  font-size: 0.74rem;
  font-weight: 700;
  background: #2b1719;
  border: 1px solid var(--pd-amber);
  color: var(--pd-amber);
  animation: pd-delta-pop 950ms var(--pd-ease-out) forwards;
}

@keyframes pd-delta-pop {
  0% { opacity: 0; transform: translateY(-4px); }
  18% { opacity: 1; transform: translateY(0); }
  80% { opacity: 1; transform: translateY(2px); }
  100% { opacity: 0; transform: translateY(7px); }
}

.pd-permission-pill {
  background: var(--pd-surface);
  border: 1px solid rgba(213, 68, 55, 0.45);
  padding: 0.4rem 0.7rem;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
  gap: 0.42rem;
  font-family: var(--pd-font-display);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pd-ivory-dim);
  transition: border-color var(--pd-t-hud) ease, background-color var(--pd-t-hud) ease, color var(--pd-t-hud) ease;
}

.pd-permission-pill img {
  width: 18px;
  height: 18px;
}

.pd-permission-pill[data-granted="true"] {
  background: rgba(23, 47, 43, 0.94);
  border-color: var(--pd-teal);
  color: #8ee0d0;
}

/* Bottom HUD Row */
.pd-hud-bottom {
  position: absolute;
  bottom: 12px;
  left: 14px;
  right: 14px;
  display: grid;
  grid-template-columns: minmax(230px, 1fr) auto minmax(200px, 1fr);
  align-items: end;
  gap: 12px;
}

.pd-hud[data-choice-open="true"] .pd-hud-bottom {
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms ease;
}

/* Lower Left: Suspicion (Primary) & Trust (Secondary) */
.pd-meters-panel {
  justify-self: start;
  width: min(310px, 34vw);
  background: var(--pd-surface);
  border: 1px solid var(--pd-brass-line);
  padding: 0.6rem 0.78rem;
  border-radius: 3px;
  display: flex;
  flex-direction: column;
  gap: 0.52rem;
}

.pd-suspicion-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.pd-suspicion-title {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-family: var(--pd-font-display);
  font-size: 0.88rem;
  font-weight: 700;
  letter-spacing: 0.09em;
}

.pd-suspicion-title img {
  width: 20px;
  height: 20px;
}

.pd-suspicion-val {
  font-family: var(--pd-font-mono);
  font-size: 0.92rem;
  font-weight: 700;
}

.pd-bar-track {
  position: relative;
  width: 100%;
  height: 9px;
  background: rgba(255, 255, 255, 0.09);
  border-radius: 2px;
  overflow: hidden;
}

.pd-bar-track--thin {
  height: 5px;
}

.pd-bar-fill {
  width: 100%;
  height: 100%;
  transform-origin: left center;
  transform: scaleX(0);
  transition: transform var(--pd-t-hud) ease-out, background-color var(--pd-t-hud) ease;
}

.pd-bar-fill--suspicion {
  background: var(--pd-ivory);
}

.pd-hud[data-band="noticeable"] .pd-bar-fill--suspicion,
.pd-hud[data-band="investigating"] .pd-bar-fill--suspicion {
  background: var(--pd-amber);
}

.pd-hud[data-band="high"] .pd-bar-fill--suspicion,
.pd-hud[data-band="critical"] .pd-bar-fill--suspicion,
.pd-hud[data-band="terminal"] .pd-bar-fill--suspicion {
  background: var(--pd-vermilion);
}

.pd-hud[data-band="high"] .pd-meters-panel,
.pd-hud[data-band="critical"] .pd-meters-panel {
  border-color: var(--pd-vermilion);
}

.pd-bar-ticks {
  position: absolute;
  inset: 0;
  background-image: linear-gradient(
    to right,
    transparent calc(20% - 1px),
    rgba(16, 17, 18, 0.75) 20%,
    transparent calc(20% + 1px),
    transparent calc(40% - 1px),
    rgba(16, 17, 18, 0.75) 40%,
    transparent calc(40% + 1px),
    transparent calc(60% - 1px),
    rgba(16, 17, 18, 0.75) 60%,
    transparent calc(60% + 1px),
    transparent calc(80% - 1px),
    rgba(16, 17, 18, 0.75) 80%,
    transparent calc(80% + 1px)
  );
  pointer-events: none;
}

.pd-observer-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.32rem;
  font-family: var(--pd-font-mono);
  font-size: 0.67rem;
  color: var(--pd-ivory-dim);
}

.pd-observer-tag {
  padding: 0.1rem 0.38rem;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(196, 161, 106, 0.25);
}

.pd-observer-tag[data-hot="true"] {
  background: rgba(213, 68, 55, 0.22);
  border-color: var(--pd-vermilion);
  color: var(--pd-ivory);
}

.pd-trust-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-top: 0.2rem;
  border-top: 1px solid rgba(241, 230, 208, 0.08);
}

.pd-trust-label {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-family: var(--pd-font-mono);
  font-size: 0.7rem;
  letter-spacing: 0.1em;
  color: var(--pd-teal);
  text-transform: uppercase;
}

.pd-trust-label img {
  width: 14px;
  height: 14px;
}

.pd-bar-fill--trust {
  background: var(--pd-teal);
}

/* Lower Centre: Interaction Prompt */
.pd-prompt-box {
  justify-self: center;
  background: rgba(16, 17, 18, 0.94);
  border: 1px solid var(--pd-amber);
  padding: 0.48rem 0.95rem;
  border-radius: 3px;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  max-width: min(420px, 44vw);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  animation: pd-prompt-in 140ms var(--pd-ease-out) both;
}

@keyframes pd-prompt-in {
  from { opacity: 0; transform: translateY(5px); }
  to { opacity: 1; transform: translateY(0); }
}

.pd-prompt-key {
  padding: 0.16rem 0.5rem;
  background: var(--pd-amber);
  color: var(--pd-charcoal);
  font-family: var(--pd-font-mono);
  font-size: 0.8rem;
  font-weight: 800;
  border-radius: 2px;
  flex-shrink: 0;
}

.pd-prompt-body {
  display: flex;
  flex-direction: column;
}

.pd-prompt-main {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--pd-ivory);
}

.pd-prompt-sub {
  font-size: 0.74rem;
  color: var(--pd-brass);
}

/* Lower Right: Compact Original SVG Inventory */
.pd-inventory-box {
  grid-column: -2;
  justify-self: end;
  background: var(--pd-surface);
  border: 1px solid var(--pd-brass-line);
  padding: 0.45rem 0.6rem;
  border-radius: 3px;
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.pd-inv-slot {
  position: relative;
  width: 52px;
  padding: 0.28rem 0.2rem 0.22rem;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(196, 161, 106, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.16rem;
}

.pd-inv-slot[data-equipped="true"] {
  border-color: var(--pd-teal);
  background: rgba(87, 151, 139, 0.16);
}

.pd-inv-slot img {
  width: 26px;
  height: 26px;
  display: block;
}

.pd-inv-name {
  font-family: var(--pd-font-mono);
  font-size: 0.58rem;
  color: var(--pd-ivory-dim);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 48px;
}

.pd-inv-badge {
  position: absolute;
  top: -6px;
  right: -4px;
  padding: 0 3px;
  font-family: var(--pd-font-mono);
  font-size: 0.52rem;
  font-weight: 700;
  background: var(--pd-teal);
  color: var(--pd-charcoal);
  border-radius: 2px;
}

/* =========================================================================
   4. SIGNATURE CINEMATIC EVENTS & NON-BLOCKING NOTIFICATIONS
   ========================================================================= */
.pd-letterbox-top,
.pd-letterbox-bottom {
  position: absolute;
  left: 0;
  right: 0;
  height: 7px;
  background: #070809;
  pointer-events: none;
  z-index: 22;
  transform: scaleY(0);
  transition: transform 240ms var(--pd-ease-out);
}

.pd-letterbox-top {
  top: 0;
  transform-origin: top;
}

.pd-letterbox-bottom {
  bottom: 0;
  transform-origin: bottom;
}

.pd-hud[data-cinematic="active"] .pd-letterbox-top,
.pd-hud[data-cinematic="active"] .pd-letterbox-bottom {
  transform: scaleY(1);
}

/* Signature Showpiece Banner (Betrayal / Steel Tumbler / Permission) */
.pd-showpiece-stage {
  position: absolute;
  top: 86px;
  left: 50%;
  transform: translateX(-50%);
  width: min(470px, 88vw);
  pointer-events: none;
  z-index: 32;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.pd-showpiece-card {
  position: relative;
  width: 100%;
  background: rgba(16, 15, 16, 0.95);
  border: 1px solid var(--pd-brass);
  border-left-width: 4px;
  padding: 0.72rem 1rem;
  border-radius: 3px;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 0.85rem;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.65);
  animation: pd-showpiece-enter 240ms var(--pd-ease-out) both;
}

@keyframes pd-showpiece-enter {
  from { opacity: 0; transform: translateY(-10px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.pd-showpiece-card--betrayal {
  border-color: var(--pd-vermilion);
  background: linear-gradient(90deg, rgba(64, 18, 24, 0.96) 0%, rgba(18, 16, 17, 0.96) 100%);
}

.pd-showpiece-card--clatter {
  border-color: var(--pd-amber);
  border-left-color: var(--pd-vermilion);
  background: linear-gradient(90deg, rgba(54, 24, 18, 0.96) 0%, rgba(16, 17, 18, 0.96) 100%);
}

.pd-showpiece-card--permission {
  border-color: var(--pd-teal);
  background: linear-gradient(90deg, rgba(20, 48, 43, 0.96) 0%, rgba(16, 17, 18, 0.96) 100%);
}

.pd-showpiece-icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
}

.pd-showpiece-body {
  flex: 1;
  min-width: 0;
}

.pd-showpiece-kicker {
  font-family: var(--pd-font-display);
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pd-ivory);
}

.pd-showpiece-card--betrayal .pd-showpiece-kicker {
  color: #ff7a6e;
}

.pd-showpiece-card--permission .pd-showpiece-kicker {
  color: #8ee0d0;
}

.pd-showpiece-detail {
  margin-top: 0.16rem;
  font-size: 0.86rem;
  color: var(--pd-ivory-dim);
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.pd-showpiece-stamp {
  width: 112px;
  height: auto;
  opacity: 0.9;
  flex-shrink: 0;
}

.pd-showpiece-sweep {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--pd-vermilion);
  transform-origin: left center;
  animation: pd-sweep-line 1.1s linear forwards;
}

.pd-showpiece-card--permission .pd-showpiece-sweep {
  background: var(--pd-teal);
}

@keyframes pd-sweep-line {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

/* Regular Non-blocking Alert Stack */
.pd-toast-stack {
  position: absolute;
  top: 86px;
  right: 14px;
  width: min(310px, 34vw);
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
  pointer-events: none;
  z-index: 28;
}

.pd-toast {
  background: rgba(16, 17, 18, 0.92);
  border: 1px solid var(--pd-brass-line);
  border-left: 3px solid var(--pd-amber);
  padding: 0.48rem 0.72rem;
  border-radius: 3px;
  font-size: 0.83rem;
  line-height: 1.35;
  color: var(--pd-ivory);
  overflow-wrap: anywhere;
  animation: pd-toast-in var(--pd-t-toast) var(--pd-ease-out) both;
}

.pd-toast[data-cue="spotted"] {
  border-left-color: var(--pd-vermilion);
  background: rgba(54, 18, 23, 0.94);
}

.pd-toast[data-cue="deal"],
.pd-toast[data-cue="permission"] {
  border-left-color: var(--pd-teal);
}

@keyframes pd-toast-in {
  from { opacity: 0; transform: translateX(14px); }
  to { opacity: 1; transform: translateX(0); }
}

/* =========================================================================
   5. DIALOGUE & NEGOTIATION OVERLAY (PHASE === "CHOICE")
   ========================================================================= */
.pd-dialogue-wrap {
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  width: min(650px, 92vw);
  pointer-events: auto;
  z-index: 36;
  animation: pd-dialog-in var(--pd-t-dialog) var(--pd-ease-out) both;
}

@keyframes pd-dialog-in {
  from { opacity: 0; transform: translate(-50%, 12px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

.pd-dialogue-card {
  background: var(--pd-surface-warm);
  border: 1px solid var(--pd-brass);
  border-top-width: 3px;
  border-radius: 4px;
  padding: 0.95rem 1.15rem;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.75);
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1rem;
  align-items: start;
}

/* Character personality framing (Section 9) */
.pd-actor--amma {
  border-color: var(--pd-brass);
  border-top-color: #9e3240;
}

.pd-actor--appa {
  border-color: var(--pd-terracotta);
  border-top-color: var(--pd-amber);
}

.pd-actor--sibling {
  border-color: var(--pd-teal);
  border-top-color: var(--pd-teal);
  background: rgba(17, 26, 26, 0.95);
}

.pd-actor--chithi {
  border-color: #8c2939;
  border-top-color: var(--pd-vermilion);
}

.pd-portrait-frame {
  width: 82px;
  height: 82px;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid var(--pd-brass);
  background: #141213;
  flex-shrink: 0;
}

.pd-portrait-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pd-dialogue-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.pd-speaker-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.pd-speaker-name {
  font-family: var(--pd-font-display);
  font-size: 1.08rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pd-ivory);
}

.pd-speaker-codename {
  font-family: var(--pd-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.14em;
  color: var(--pd-brass);
}

.pd-contract-banner {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.25rem 0.6rem;
  background: rgba(87, 151, 139, 0.14);
  border: 1px dashed var(--pd-teal);
  border-radius: 2px;
  font-family: var(--pd-font-mono);
  font-size: 0.72rem;
  color: #9be3d6;
}

.pd-dialogue-line {
  margin: 0;
  font-size: 0.96rem;
  line-height: 1.45;
  color: var(--pd-ivory);
  overflow-wrap: anywhere;
}

.pd-choices-list {
  display: flex;
  flex-direction: column;
  gap: 0.44rem;
  margin-top: 0.2rem;
}

.pd-choice-btn {
  pointer-events: auto;
  width: 100%;
  text-align: left;
  padding: 0.56rem 0.78rem;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(196, 161, 106, 0.36);
  border-radius: 3px;
  color: var(--pd-ivory);
  font-family: var(--pd-font-body);
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  transition:
    transform var(--pd-t-btn) ease,
    background-color var(--pd-t-btn) ease,
    border-color var(--pd-t-btn) ease;
}

.pd-choice-btn:hover:not(:disabled),
.pd-choice-btn:focus-visible {
  background: rgba(196, 161, 106, 0.16);
  border-color: var(--pd-amber);
  transform: translateX(3px);
  outline: none;
}

.pd-choice-btn:focus-visible {
  box-shadow: 0 0 0 2px var(--pd-amber);
}

.pd-choice-btn:active:not(:disabled) {
  transform: translateX(1px) scale(0.99);
}

.pd-choice-key {
  width: 24px;
  height: 24px;
  border-radius: 2px;
  background: var(--pd-brass);
  color: var(--pd-charcoal);
  font-family: var(--pd-font-mono);
  font-size: 0.78rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.pd-choice-label {
  flex: 1;
  overflow-wrap: anywhere;
}

/* =========================================================================
   6. MODAL DIALOGS (CONTROLS, SETTINGS, PAUSE)
   ========================================================================= */
.pd-modal-backdrop {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: rgba(10, 11, 12, 0.82);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  z-index: 60;
  animation: pd-fade-in 180ms ease-out both;
}

.pd-modal-panel {
  width: min(500px, 92vw);
  max-height: 88vh;
  overflow-y: auto;
  background: #141517;
  border: 1px solid var(--pd-brass);
  border-top: 3px solid var(--pd-amber);
  border-radius: 4px;
  padding: 1.35rem 1.5rem;
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.8);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.pd-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(196, 161, 106, 0.25);
  padding-bottom: 0.65rem;
}

.pd-modal-title {
  margin: 0;
  font-family: var(--pd-font-display);
  font-size: 1.32rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pd-ivory);
}

.pd-controls-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.55rem 1rem;
  align-items: center;
  font-size: 0.9rem;
}

.pd-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.35rem 0;
}

.pd-setting-row label {
  font-size: 0.9rem;
  color: var(--pd-ivory);
  font-weight: 600;
}

.pd-slider {
  width: 170px;
  accent-color: var(--pd-amber);
  cursor: pointer;
}

.pd-seg-group {
  display: inline-flex;
  border: 1px solid var(--pd-brass-line);
  border-radius: 3px;
  overflow: hidden;
}

.pd-seg-btn {
  pointer-events: auto;
  border: none;
  background: #1a1c1f;
  color: var(--pd-ivory-dim);
  font-family: var(--pd-font-mono);
  font-size: 0.75rem;
  padding: 0.38rem 0.68rem;
  cursor: pointer;
  text-transform: uppercase;
}

.pd-seg-btn[aria-pressed="true"] {
  background: var(--pd-brass);
  color: var(--pd-charcoal);
  font-weight: 700;
}

.pd-seg-btn:focus-visible {
  outline: 2px solid var(--pd-amber);
  outline-offset: -2px;
}

.pd-pause-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  padding-top: 0.4rem;
}

/* =========================================================================
   7. RESULTS SCREEN — PERSONAL MISSION REPORT & FINAL PUNCHLINE
   ========================================================================= */
.pd-result-overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: rgba(10, 11, 12, 0.88);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  z-index: 50;
  animation: pd-fade-in var(--pd-t-screen) ease-out both;
}

.pd-result-dossier {
  width: min(560px, 94vw);
  max-height: 92vh;
  overflow-y: auto;
  background: #141517;
  border: 1px solid var(--pd-brass);
  border-top-width: 4px;
  border-radius: 4px;
  padding: clamp(1.1rem, 2.5vh, 1.6rem) clamp(1.2rem, 3vw, 1.8rem);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* Five Differentiated Ending Treatments (Section 15, 16, 17) */
.pd-result--ghost {
  border-color: var(--pd-ivory);
  background: linear-gradient(180deg, #191c20 0%, #121315 100%);
}

.pd-result--responsible {
  border-color: var(--pd-teal);
  background: linear-gradient(180deg, #142623 0%, #121415 100%);
}

.pd-result--escape {
  border-color: var(--pd-amber);
  background: linear-gradient(180deg, #241b13 0%, #121315 100%);
}

.pd-result--prisoner {
  border-color: var(--pd-vermilion);
  background: linear-gradient(180deg, #2b1317 0%, #111112 100%);
}

.pd-result--timeout {
  border-color: var(--pd-terracotta);
  background: linear-gradient(180deg, #221917 0%, #111214 100%);
}

.pd-result-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  border-bottom: 1px solid rgba(196, 161, 106, 0.25);
  padding-bottom: 0.85rem;
}

.pd-result-kicker {
  font-family: var(--pd-font-mono);
  font-size: 0.74rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--pd-brass);
}

.pd-result--prisoner .pd-result-kicker {
  color: var(--pd-vermilion);
}

.pd-result--responsible .pd-result-kicker {
  color: var(--pd-teal);
}

.pd-result-ending {
  margin: 0.22rem 0 0;
  font-family: var(--pd-font-display);
  font-size: clamp(1.65rem, 3vw, 2.15rem);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pd-ivory);
  line-height: 1.08;
}

.pd-result-sub {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--pd-ivory-dim);
  line-height: 1.4;
}

.pd-result-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.65rem;
}

.pd-stat-cell {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(196, 161, 106, 0.24);
  padding: 0.62rem 0.75rem;
  border-radius: 3px;
}

.pd-stat-label {
  font-family: var(--pd-font-mono);
  font-size: 0.66rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--pd-brass);
}

.pd-stat-value {
  margin-top: 0.22rem;
  font-family: var(--pd-font-mono);
  font-size: 1.22rem;
  font-weight: 700;
  color: var(--pd-ivory);
}

.pd-result-tip {
  background: rgba(196, 161, 106, 0.08);
  border-left: 3px solid var(--pd-brass);
  padding: 0.68rem 0.9rem;
  border-radius: 0 3px 3px 0;
  font-size: 0.9rem;
  line-height: 1.42;
  color: var(--pd-ivory);
  overflow-wrap: anywhere;
}

.pd-result-tip-label {
  display: block;
  font-family: var(--pd-font-mono);
  font-size: 0.66rem;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--pd-brass);
  margin-bottom: 0.2rem;
}

/* Second Beat Victory Cancellation Punchline */
.pd-cancel-gag {
  background: #101417;
  border: 1px solid rgba(228, 154, 66, 0.55);
  border-left: 4px solid var(--pd-amber);
  border-radius: 6px;
  padding: 0.75rem 0.95rem;
  animation: pd-gag-enter 320ms var(--pd-ease-out) both;
}

@keyframes pd-gag-enter {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}

.pd-cancel-gag-header {
  display: flex;
  justify-content: space-between;
  font-family: var(--pd-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  color: var(--pd-amber);
  margin-bottom: 0.25rem;
}

.pd-cancel-gag-text {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--pd-ivory);
}

.pd-result-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-top: 0.35rem;
}

/* =========================================================================
   8. RESPONSIVE & ACCESSIBILITY (1280x720, 1366x768, 1920x1080, REDUCED MOTION)
   ========================================================================= */
@media (max-height: 780px) {
  .pd-title-content {
    padding: 1.1rem 2rem;
  }
  .pd-title-logo {
    width: min(460px, 76vw);
  }
  .pd-title-main {
    gap: 0.75rem;
  }
  .pd-menu-item {
    padding: 0.62rem 1rem 0.62rem 1.9rem;
    font-size: 1rem;
  }
  .pd-dialogue-wrap {
    bottom: 12px;
  }
}

@media (max-width: 900px) {
  .pd-hud-top {
    grid-template-columns: 1fr auto;
  }
  .pd-status-cluster {
    grid-column: 1 / -1;
    justify-self: end;
  }
  .pd-hud-bottom {
    grid-template-columns: 1fr 1fr;
  }
  .pd-prompt-box {
    grid-column: 1 / -1;
    order: -1;
    max-width: 92vw;
  }
  .pd-objective-box,
  .pd-meters-panel {
    max-width: 46vw;
    width: auto;
  }
  .pd-result-stats {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 1160px) {
  .pd-hud[data-cinematic="active"] .pd-toast-stack { top: 190px; }
}
@media (max-width: 900px) {
  .pd-toast-stack, .pd-showpiece-stage { top: 145px; }
  .pd-toast-stack { width: min(340px, 92vw); }
  .pd-hud[data-cinematic="active"] .pd-toast-stack { visibility: hidden; }
}
/* =========================================================================
   9. V2.0 CAMPAIGN SELECT, CHECKLIST, HIDING, DIALOGUE TIMER & CAPTIONS
   ========================================================================= */
.pd-campaign-overlay {
  position: absolute;
  inset: 0;
  pointer-events: auto;
  background: radial-gradient(circle at 30% 30%, rgba(20, 18, 22, 0.94), rgba(10, 11, 13, 0.96));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 48;
}

.pd-campaign-panel {
  width: min(860px, 95vw);
  max-height: 92vh;
  overflow-y: auto;
  background: #141518;
  border: 1px solid var(--pd-brass);
  border-top: 3px solid var(--pd-amber);
  border-radius: 4px;
  padding: 1.15rem 1.35rem;
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
  box-shadow: 0 22px 54px rgba(0, 0, 0, 0.85);
}

.pd-campaign-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 0.6rem;
}

.pd-chapter-card {
  pointer-events: auto;
  text-align: left;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(196, 161, 106, 0.3);
  border-radius: 3px;
  padding: 0.68rem 0.78rem;
  color: var(--pd-ivory);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  transition: border-color var(--pd-t-btn) ease, background-color var(--pd-t-btn) ease;
}

.pd-chapter-card:hover:not(:disabled),
.pd-chapter-card:focus-visible {
  border-color: var(--pd-amber);
  background: rgba(196, 161, 106, 0.14);
  outline: none;
}

.pd-chapter-card:focus-visible {
  box-shadow: 0 0 0 2px var(--pd-amber);
}

.pd-chapter-card[data-selected="true"] {
  border-color: var(--pd-amber);
  border-left: 3px solid var(--pd-vermilion);
  background: rgba(84, 30, 37, 0.42);
}

.pd-chapter-card:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.pd-chapter-num {
  font-family: var(--pd-font-mono);
  font-size: 0.66rem;
  letter-spacing: 0.12em;
  color: var(--pd-brass);
  display: flex;
  justify-content: space-between;
  gap: 0.4rem;
}

.pd-chapter-title {
  font-family: var(--pd-font-display);
  font-size: 0.98rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.pd-chapter-desc {
  font-size: 0.78rem;
  color: var(--pd-ivory-dim);
  line-height: 1.32;
}

.pd-chapter-detail {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(196, 161, 106, 0.28);
  border-left: 3px solid var(--pd-teal);
  padding: 0.72rem 0.9rem;
  border-radius: 3px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 0.5rem 1rem;
  font-size: 0.82rem;
}

.pd-diff-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}

.pd-diff-btn {
  pointer-events: auto;
  text-align: left;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(196, 161, 106, 0.32);
  border-radius: 3px;
  padding: 0.52rem 0.65rem;
  color: var(--pd-ivory);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
}

.pd-diff-btn[aria-pressed="true"] {
  border-color: var(--pd-amber);
  background: rgba(84, 30, 37, 0.62);
}

.pd-diff-btn:focus-visible {
  outline: 2px solid var(--pd-amber);
  outline-offset: 2px;
}

.pd-diff-name {
  font-family: var(--pd-font-display);
  font-size: 0.88rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.pd-diff-meta {
  font-family: var(--pd-font-mono);
  font-size: 0.65rem;
  color: var(--pd-ivory-dim);
  line-height: 1.25;
}

.pd-area-chip {
  display: inline-block;
  padding: 0.08rem 0.36rem;
  border-radius: 2px;
  background: rgba(87, 151, 139, 0.22);
  border: 1px solid var(--pd-teal);
  color: #9be3d6;
  font-family: var(--pd-font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.pd-task-list {
  margin: 0.38rem 0 0;
  padding: 0.34rem 0 0;
  border-top: 1px solid rgba(241, 230, 208, 0.1);
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.18rem;
  font-size: 0.74rem;
  color: var(--pd-ivory-dim);
}

.pd-task-item[data-done="true"] {
  color: var(--pd-teal);
  text-decoration: line-through;
}

.pd-household-pill {
  background: var(--pd-surface);
  border: 1px solid var(--pd-brass-line);
  padding: 0.36rem 0.68rem;
  border-radius: 3px;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-family: var(--pd-font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--pd-ivory);
}

.pd-household-pill[data-alert="investigate"],
.pd-household-pill[data-alert="question"] {
  border-color: var(--pd-amber);
  color: var(--pd-amber);
}

.pd-household-pill[data-alert="search"],
.pd-household-pill[data-alert="lockdown"],
.pd-household-pill[data-alert="busted"] {
  border-color: var(--pd-vermilion);
  background: rgba(54, 18, 22, 0.94);
  color: #ff9d93;
}

.pd-hiding-banner {
  position: absolute;
  left: 50%;
  bottom: 108px;
  transform: translateX(-50%);
  background: rgba(18, 36, 33, 0.94);
  border: 1px solid var(--pd-teal);
  padding: 0.36rem 0.85rem;
  border-radius: 3px;
  font-family: var(--pd-font-mono);
  font-size: 0.74rem;
  letter-spacing: 0.08em;
  color: #9be3d6;
  pointer-events: none;
  z-index: 30;
}

.pd-floor-banner {
  position: absolute;
  top: 76px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(16, 17, 18, 0.92);
  border: 1px solid var(--pd-teal);
  padding: 0.28rem 0.78rem;
  border-radius: 3px;
  font-family: var(--pd-font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: #9be3d6;
  text-transform: uppercase;
  pointer-events: none;
  z-index: 31;
}

.pd-caption-pill {
  font-family: var(--pd-font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.1em;
  color: var(--pd-amber);
  text-transform: uppercase;
  margin-right: 0.45rem;
}

.pd-answer-timer {
  font-family: var(--pd-font-mono);
  font-size: 0.74rem;
  font-weight: 800;
  padding: 0.14rem 0.48rem;
  border-radius: 2px;
  background: rgba(213, 68, 55, 0.22);
  border: 1px solid var(--pd-vermilion);
  color: #ff9d93;
}

.pd-outcome-meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 0.48rem;
  font-family: var(--pd-font-mono);
  font-size: 0.76rem;
}

.pd-outcome-chip {
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid rgba(196, 161, 106, 0.22);
  padding: 0.42rem 0.58rem;
  border-radius: 3px;
}

@media (max-width: 720px) {
  .pd-diff-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 540px) {
  .pd-task-list,
  .pd-inv-name,
  .pd-observer-strip {
    display: none;
  }
  .pd-inv-slot {
    width: 38px;
    padding: 0.2rem;
  }
  .pd-title-content { padding: 16px; }
  .pd-title-logo { width: 100%; }
  .pd-title-main, .pd-menu-nav, .pd-menu-item { max-width: 100%; }
  .pd-title-footer { font-size: 0.66rem; }
  .pd-deadline-box { min-width: 124px; padding-inline: 6px; }
  .pd-hud-top, .pd-hud-bottom { left: 8px; right: 8px; gap: 6px; }
  .pd-meters-panel { max-width: none; padding: 7px; }
  .pd-inventory-box { display:grid; grid-template-columns:repeat(3, 38px); padding: 4px; gap: 4px; }
  .pd-dialogue-card { padding: 10px; gap: 6px; grid-template-columns: 1fr; }
  .pd-dialogue-card > img, .pd-showpiece-stamp { display:none; }
  .pd-result-actions { flex-wrap: wrap; }
  .pd-modal-panel { padding: 12px; }
  .pd-showpiece-stage { width: 96vw; }
}
@media(max-width:540px){
  .pd-campaign-panel {padding:12px;gap:10px}
  .pd-campaign-grid {grid-template-columns:repeat(2,minmax(0,1fr)); gap:5px}
  .pd-chapter-card {padding:8px}
  .pd-chapter-title {font-size:.76rem;overflow-wrap:anywhere}
  .pd-chapter-desc {font-size:.66rem}
  .pd-chapter-detail {gap:6px;padding:8px}
  .pd-chapter-detail > div:first-child {display:none}
  .pd-chapter-card:not(:disabled) .pd-chapter-desc {display:none}
  .pd-diff-btn {padding:6px}
  .pd-campaign-panel > .pd-result-actions {margin:0}
}
@media(min-width: 900px) and (max-height: 660px){
  .pd-campaign-panel {padding:12px;gap:8px}
  .pd-campaign-grid {gap:5px}
  .pd-chapter-card {padding:6px 10px}
  .pd-chapter-detail {padding:6px 10px}
  .pd-diff-btn {padding:6px}
  .pd-campaign-panel > .pd-result-actions {margin:0}
}
@media (prefers-reduced-motion: reduce) {
  .pd-root *,
  .pd-root *::before,
  .pd-root *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .pd-title-fan-shadow {
    animation: none !important;
  }
}

.pd-root[data-reduced-motion="true"] *,
.pd-root[data-reduced-motion="true"] *::before,
.pd-root[data-reduced-motion="true"] *::after {
  animation-duration: 0.01ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 0.01ms !important;
}
`;

export function ensureUIStyles(doc: Document = document): void {
  if (doc.querySelector(`style[${PD_STYLE_ATTR}]`)) return;
  const style = doc.createElement('style');
  style.setAttribute(PD_STYLE_ATTR, 'true');
  style.textContent = PD_CSS;
  doc.head.appendChild(style);
}
