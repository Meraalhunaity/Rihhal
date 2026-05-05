/**
 * RAHHAL - Anti-Gravity Background Animation
 * Floating clouds, suitcases, stars, and traditional symbols
 * in slow zero-gravity motion.
 */

const FLOATING_ELEMENTS = [
  // Clouds
  { type: 'cloud', count: 5 },
  // Suitcases
  { type: 'suitcase', count: 3 },
  // Stars / sparkles
  { type: 'star', count: 8 },
  // Compass rose
  { type: 'compass', count: 2 },
  // Paper plane
  { type: 'plane', count: 3 },
];

const SVG_SHAPES = {
  cloud: `<svg viewBox="0 0 80 50" fill="none" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="40" cy="35" rx="35" ry="18" fill="white" fill-opacity="0.55"/>
    <ellipse cx="25" cy="28" rx="18" ry="15" fill="white" fill-opacity="0.55"/>
    <ellipse cx="55" cy="26" rx="16" ry="14" fill="white" fill-opacity="0.55"/>
    <ellipse cx="40" cy="24" rx="22" ry="16" fill="white" fill-opacity="0.55"/>
  </svg>`,

  suitcase: `<svg viewBox="0 0 60 70" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="5" y="18" width="50" height="42" rx="8" fill="#C97B3A" fill-opacity="0.75"/>
    <rect x="5" y="18" width="50" height="42" rx="8" stroke="#8B4513" stroke-opacity="0.4" stroke-width="2"/>
    <rect x="20" y="8" width="20" height="12" rx="4" fill="none" stroke="#8B4513" stroke-opacity="0.6" stroke-width="3"/>
    <rect x="5" y="35" width="50" height="5" fill="#8B4513" fill-opacity="0.3"/>
    <circle cx="30" cy="37" r="4" fill="#F5DEB3" fill-opacity="0.9"/>
    <circle cx="30" cy="37" r="2" fill="#C97B3A" fill-opacity="0.9"/>
  </svg>`,

  star: `<svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
    <polygon points="20,2 24,14 37,14 27,22 31,35 20,27 9,35 13,22 3,14 16,14" 
      fill="#FFD700" fill-opacity="0.7" stroke="#FFA500" stroke-opacity="0.4" stroke-width="1"/>
  </svg>`,

  compass: `<svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="30" cy="30" r="28" stroke="white" stroke-opacity="0.4" stroke-width="2" fill="white" fill-opacity="0.12"/>
    <polygon points="30,6 35,30 30,54 25,30" fill="#DC143C" fill-opacity="0.7"/>
    <polygon points="30,6 35,30 30,54 25,30" fill="white" fill-opacity="0" 
      transform="rotate(180, 30, 30)"/>
    <polygon points="6,30 30,25 54,30 30,35" fill="white" fill-opacity="0.55"/>
    <circle cx="30" cy="30" r="4" fill="white" fill-opacity="0.8"/>
  </svg>`,

  plane: `<svg viewBox="0 0 60 60" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M5 30 L55 10 L45 30 L55 50 Z" fill="white" fill-opacity="0.65"/>
    <path d="M15 30 L35 24 L35 36 Z" fill="white" fill-opacity="0.45"/>
    <path d="M20 27 L5 18" stroke="white" stroke-opacity="0.5" stroke-width="3" stroke-linecap="round"/>
    <path d="M20 33 L5 42" stroke="white" stroke-opacity="0.5" stroke-width="3" stroke-linecap="round"/>
  </svg>`,
};

class FloatingElement {
  constructor(type, container) {
    this.type = type;
    this.container = container;
    this.el = document.createElement('div');
    this.el.className = `float-el float-${type}`;
    this.el.innerHTML = SVG_SHAPES[type];

    // Random initial state
    this.size = this._rand(40, 90);
    this.x = this._rand(0, 100);     // vw %
    this.y = this._rand(0, 100);     // vh %
    this.vx = (Math.random() - 0.5) * 0.012;
    this.vy = (Math.random() - 0.5) * 0.008;
    this.rotation = this._rand(0, 360);
    this.rotSpeed = (Math.random() - 0.5) * 0.03;
    this.opacity = this._rand(0.35, 0.7);
    this.driftX = this._rand(0, Math.PI * 2);
    this.driftY = this._rand(0, Math.PI * 2);
    this.driftSpeed = this._rand(0.0003, 0.0008);

    this._applyStyle();
    container.appendChild(this.el);
  }

  _rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  _applyStyle() {
    Object.assign(this.el.style, {
      position: 'absolute',
      width: `${this.size}px`,
      height: `${this.size}px`,
      left: `${this.x}vw`,
      top: `${this.y}vh`,
      opacity: this.opacity,
      transform: `rotate(${this.rotation}deg)`,
      pointerEvents: 'none',
      willChange: 'transform, left, top',
      filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.08))',
    });
  }

  update(t) {
    // Gentle sine-wave drift (zero gravity feel)
    this.x += this.vx + Math.sin(t * this.driftSpeed + this.driftX) * 0.005;
    this.y += this.vy + Math.cos(t * this.driftSpeed + this.driftY) * 0.004;
    this.rotation += this.rotSpeed;

    // Wrap around edges
    if (this.x > 110) this.x = -15;
    if (this.x < -15) this.x = 110;
    if (this.y > 110) this.y = -15;
    if (this.y < -15) this.y = 110;

    this.el.style.transform = `rotate(${this.rotation}deg)`;
    this.el.style.left = `${this.x}vw`;
    this.el.style.top = `${this.y}vh`;
  }
}

export class BackgroundAnimator {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.elements = [];
    this.running = false;
    this.frameId = null;
    this._init();
  }

  _init() {
    FLOATING_ELEMENTS.forEach(({ type, count }) => {
      for (let i = 0; i < count; i++) {
        this.elements.push(new FloatingElement(type, this.container));
      }
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = (t) => {
      this.elements.forEach((el) => el.update(t));
      this.frameId = requestAnimationFrame(loop);
    };
    this.frameId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.frameId) cancelAnimationFrame(this.frameId);
  }

  setTheme(theme) {
    // theme: 'sunrise' | 'day' | 'sunset' | 'night'
    document.documentElement.setAttribute('data-theme', theme);
  }
}
