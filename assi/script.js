let audioEnabled = true;
let particleIntensity = 1;
let autoMode = true;
let audioContext = null;

// flags to avoid repeated triggers
let hasCelebrated = false;
let oneDayShown = false;
let autoInterval = null;

// Compute the next upcoming Jan 1 (midnight). If today is before that date, use this year's Jan 1, otherwise next year's.
function computeTargetDate() {
    const now = new Date();
    let target = new Date(now.getFullYear(), 0, 1);
    // if target is not strictly in the future (now >= target), move to next year
    if (now >= target) {
        target = new Date(now.getFullYear() + 1, 0, 1);
    }
    return target;
}

// Add a persistent target date (compute once on load)
let targetDate = computeTargetDate();

// Initialize AudioContext on first user interaction
function initAudioContext() {
    if (!audioContext) {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Audio not supported on this device');
        }
    }
    return audioContext;
}

// Fade helper for HTMLMediaElement volume using requestAnimationFrame
function fadeAudioElement(audioEl, from, to, durationMs) {
    if (!audioEl) return;
    const startTime = Date.now();
    audioEl.volume = Math.max(0, Math.min(1, from));
    
    const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        audioEl.volume = from + (to - from) * progress;
        
        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    };
    requestAnimationFrame(animate);
}

function tryAutoplayOnLoad() {
    const bgAudio = document.getElementById('backgroundMusic');
    if (!bgAudio) return Promise.resolve();

    // Start with muted/zero volume to increase chance of autoplay success
    bgAudio.volume = 0;
    bgAudio.currentTime = 0;
    return bgAudio.play().then(() => {
        // Fade in to audible
        fadeAudioElement(bgAudio, 0, 1, 1800);
        // Also play opening sounds via AudioContext if allowed
        const ctx = initAudioContext();
        if (ctx && ctx.state === 'running') {
            playOpeningSound();
        }
        // ensure overlay hidden if it exists
        const overlay = document.getElementById('playOverlay');
        if (overlay) {
            overlay.classList.add('hidden');
            overlay.setAttribute('aria-hidden', 'true');
        }
    }).catch((err) => {
        // Autoplay blocked; show overlay for user gesture
        const overlay = document.getElementById('playOverlay');
        if (overlay) overlay.classList.remove('hidden');
        if (overlay) overlay.setAttribute('aria-hidden', 'false');
        return Promise.reject(err);
    });
}

function dramaticPlay() {
    const overlay = document.getElementById('playOverlay');
    const bgAudio = document.getElementById('backgroundMusic');
    const ctx = initAudioContext();
    if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
    }
    if (bgAudio) {
        bgAudio.currentTime = 0;
        bgAudio.volume = 0;
        bgAudio.play().catch(() => {});
        // fade up
        fadeAudioElement(bgAudio, 0, 1, 2000);
    }
    // play opening WebAudio flourish
    playOpeningSound();
    // hide overlay
    if (overlay) {
        overlay.classList.add('hidden');
        overlay.setAttribute('aria-hidden', 'true');
    }
}

// Theme Toggle
document.getElementById('themeBtn').addEventListener('click', function() {
    document.body.classList.toggle('dark-mode');
    this.textContent = document.body.classList.contains('dark-mode') ? '☀️' : '🌙';
});

// Music Toggle — now plays/pauses background <audio> and resumes AudioContext when enabling
document.getElementById('musicBtn').addEventListener('click', function() {
    audioEnabled = !audioEnabled;
    const btn = this;
    const bgAudio = document.getElementById('backgroundMusic');
    btn.style.opacity = audioEnabled ? '1' : '0.5';
    btn.textContent = audioEnabled ? '🔊' : '🔈';

    const ctx = initAudioContext();
    if (ctx && ctx.state === 'suspended' && audioEnabled) {
        ctx.resume().catch(() => {});
    }

    if (bgAudio) {
        if (audioEnabled) {
            bgAudio.play().catch(() => {});
        } else {
            bgAudio.pause();
        }
    }
});

// Particle Intensity Control
const intensitySlider = document.getElementById('intensitySlider');
if (intensitySlider) {
    intensitySlider.addEventListener('input', function() {
        particleIntensity = parseFloat(this.value);
    });
}

// Countdown Timer (use persistent targetDate)
function updateCountdown() {
    const now = new Date();
    const diff = targetDate - now;
    let remaining = diff;
    if (remaining <= 0) remaining = 0;

    const days = Math.floor(remaining / (1000 * 60 * 60 * 24));
    const hours = Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((remaining % (1000 * 60)) / 1000);

    const daysEl = document.getElementById('days');
    const hoursEl = document.getElementById('hours');
    const minutesEl = document.getElementById('minutes');
    const secondsEl = document.getElementById('seconds');

    if (daysEl) daysEl.textContent = days;
    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
    if (minutesEl) minutesEl.textContent = String(minutes).padStart(2, '0');
    if (secondsEl) secondsEl.textContent = String(seconds).padStart(2, '0');

    // Show one-day banner when within 24 hours
    const oneDayMs = 24 * 60 * 60 * 1000;
    const banner = document.getElementById('oneDayBanner');
    if (diff > 0 && diff <= oneDayMs && !oneDayShown) {
        oneDayShown = true;
        if (banner) banner.classList.add('show');
        // optional opening tone
        playOpeningSound();
    } else if (diff > oneDayMs && oneDayShown) {
        oneDayShown = false;
        if (banner) banner.classList.remove('show');
    }

    // Celebration when countdown reaches zero — trigger once
    if (diff <= 0 && autoMode && !hasCelebrated) {
        hasCelebrated = true;
        // Ensure audio context is resumed before playing celebration sounds
        const ctx = initAudioContext();
        if (ctx && ctx.state === 'suspended') {
            ctx.resume().catch(() => {});
        }
        // make sure background audio is enabled and playing
        audioEnabled = true;
        const bgAudio = document.getElementById('backgroundMusic');
        if (bgAudio) {
            bgAudio.currentTime = 0;
            bgAudio.play().catch(() => {});
            fadeAudioElement(bgAudio, bgAudio.volume || 0, 1, 1200);
        }
        createConfetti();
        createFirecrackers();
        // launch a prominent rocket that explodes into celebration particles
        createBigFirecracker(window.innerWidth / 2, window.innerHeight);
        // advance targetDate by one year so we don't immediately retrigger
        targetDate = new Date(targetDate.getFullYear() + 1, 0, 1);
        // hide banner immediately if visible
        if (banner) banner.classList.remove('show');
        // after short delay allow next-year countdown to re-show one-day when appropriate
        setTimeout(() => { hasCelebrated = false; }, 5000);
        // ensure auto mode loop is running
        if (autoMode) startAutoMode();
    }
}

setInterval(updateCountdown, 1000);
updateCountdown();

// Enhanced Confetti Creator
function createConfetti() {
    playSound();
    const confettiContainer = document.getElementById('confetti');
    if (!confettiContainer) return;
    const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f9ca24', '#6c5ce7', '#ff9ff3', '#feca57', '#a4ff00', '#ff006e', '#00d4ff'];
    const shapes = ['circle', 'square', 'triangle', 'star'];
    const count = Math.floor(60 * particleIntensity);

    for (let i = 0; i < count; i++) {
        const confetti = document.createElement('div');
        const size = Math.random() * 8 + 5;
        const shape = shapes[Math.floor(Math.random() * shapes.length)];
        const color = colors[Math.floor(Math.random() * colors.length)];
        const duration = Math.random() * 3 + 2;
        const xMove = (Math.random() - 0.5) * 300;
        const rotation = Math.random() * 360;

        confetti.style.position = 'fixed';
        confetti.style.width = size + 'px';
        confetti.style.height = size + 'px';
        confetti.style.backgroundColor = color;
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.top = '-20px';
        confetti.style.opacity = '1';
        confetti.style.zIndex = '100';

        if (shape === 'circle') {
            confetti.style.borderRadius = '50%';
        } else if (shape === 'triangle') {
            confetti.style.width = '0';
            confetti.style.height = '0';
            confetti.style.borderLeft = (size / 2) + 'px solid transparent';
            confetti.style.borderRight = (size / 2) + 'px solid transparent';
            confetti.style.borderBottom = size + 'px solid ' + color;
            confetti.style.backgroundColor = 'transparent';
        } else if (shape === 'star') {
            confetti.innerHTML = '⭐';
            confetti.style.fontSize = size + 'px';
            confetti.style.backgroundColor = 'transparent';
        }

        confettiContainer.appendChild(confetti);

        confetti.animate([
            { transform: `translateY(0px) translateX(0px) rotate(0deg) scale(1)`, opacity: 1 },
            { transform: `translateY(${window.innerHeight + 20}px) translateX(${xMove}px) rotate(${rotation}deg) scale(0)`, opacity: 0 }
        ], {
            duration: duration * 1000,
            easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
            fill: 'forwards'
        });

        setTimeout(() => confetti.remove(), duration * 1000);
    }
}

// Enhanced Firecracker Creator with Trails and Colors
function createFirecrackers() {
    playFirecrackerSound();
    let firecrackerContainer = document.getElementById('firecrackers');
    let trailsContainer = document.getElementById('trails');
    // If expected containers are missing, create and append them to body
    if (!firecrackerContainer) {
        firecrackerContainer = document.createElement('div');
        firecrackerContainer.id = 'firecrackers';
        firecrackerContainer.className = 'firecrackers';
        document.body.appendChild(firecrackerContainer);
    }
    if (!trailsContainer) {
        trailsContainer = document.createElement('div');
        trailsContainer.id = 'trails';
        trailsContainer.className = 'trails';
        document.body.appendChild(trailsContainer);
    }
    const colors = [
        '#ff4444', '#ffaa00', '#ffff00', '#ff6b6b', '#feca57',
        '#ff1493', '#00ffff', '#00ff00', '#ff00ff', '#00ff88',
        '#ff6347', '#ffd700', '#ff69b4', '#00fa9a', '#ff8c00'
    ];
    
    // Clamp values to avoid zero or excessive particles
    const particlesPerBurst = Math.max(4, Math.min(200, Math.floor(40 * particleIntensity)));
    const burstCount = Math.max(1, Math.min(12, Math.ceil(5 * particleIntensity)));

    for (let burst = 0; burst < burstCount; burst++) {
        setTimeout(() => {
            // Random position from all sides
            let centerX, centerY;
            const side = Math.floor(Math.random() * 4);
            
            if (side === 0) { // Top
                centerX = Math.random() * window.innerWidth;
                centerY = 0;
            } else if (side === 1) { // Right
                centerX = window.innerWidth;
                centerY = Math.random() * window.innerHeight;
            } else if (side === 2) { // Bottom
                centerX = Math.random() * window.innerWidth;
                centerY = window.innerHeight;
            } else { // Left
                centerX = 0;
                centerY = Math.random() * window.innerHeight;
            }

            for (let i = 0; i < particlesPerBurst; i++) {
                const firecracker = document.createElement('div');
                firecracker.className = 'firecracker';
                const color = colors[Math.floor(Math.random() * colors.length)];
                const angle = (i / particlesPerBurst) * Math.PI * 2;
                const velocity = Math.random() * 300 + 150;
                const endX = Math.cos(angle) * velocity;
                const endY = Math.sin(angle) * velocity;
                const duration = Math.random() * 0.8 + 0.6;

                firecracker.style.backgroundColor = color;
                firecracker.style.left = centerX + 'px';
                firecracker.style.top = centerY + 'px';
                firecracker.style.boxShadow = `0 0 15px ${color}`;

                // ensure visible above other layers
                firecracker.style.zIndex = '150';
                firecrackerContainer.appendChild(firecracker);

                // Create trail effect
                createTrail(centerX, centerY, endX, endY, color, duration, trailsContainer);

                firecracker.animate([
                    { transform: `translate(0, 0) scale(1)`, opacity: 1 },
                    { transform: `translate(${endX}px, ${endY}px) scale(0)`, opacity: 0 }
                ], {
                    duration: duration * 1000,
                    easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
                    fill: 'forwards'
                });

                // ensure removal even if animation doesn't run
                setTimeout(() => { try { firecracker.remove(); } catch (e) {} }, duration * 1000 + 200);
            }
        }, burst * 200);
    }
}

// Create a big rocket-style firecracker that flies up then explodes into celebration particles
function createBigFirecracker(startX, startY) {
    try {
        const container = document.getElementById('firecrackers') || document.body;
        const rocket = document.createElement('div');
        rocket.className = 'big-firecracker';
        const sx = (typeof startX === 'number') ? startX : window.innerWidth / 2;
        const sy = (typeof startY === 'number') ? startY : window.innerHeight;
        rocket.style.left = sx + 'px';
        rocket.style.top = sy + 'px';
        container.appendChild(rocket);

        const apexY = Math.max(80, window.innerHeight * 0.15 + Math.random() * window.innerHeight * 0.2);
        const apexX = sx + (Math.random() - 0.5) * 120;
        const duration = 900 + Math.random() * 700;

        rocket.animate([
            { transform: 'translateY(0) scale(1)', opacity: 1 },
            { transform: `translateY(${apexY - sy}px) translateX(${apexX - sx}px) scale(1)`, opacity: 1 }
        ], { duration: duration, easing: 'cubic-bezier(0.2,0.8,0.2,1)', fill: 'forwards' });

        setTimeout(() => {
            try { rocket.remove(); } catch (e) {}
            // explosion
            createCelebrationParticles(apexX, apexY, { count: 80 });
            // sound
            playFirecrackerSound();
            playSound();
        }, duration + 20);
    } catch (e) {
        console.log('createBigFirecracker error', e);
    }
}

// Create celebration particle burst at (x,y)
function createCelebrationParticles(x, y, opts) {
    const options = opts || {};
    const count = options.count || 60;
    const colors = options.colors || ['#ffde59', '#ff6b6b', '#4ecdc4', '#6c5ce7', '#00d4ff', '#ff9ff3'];
    const container = document.getElementById('confetti') || document.body;

    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        p.className = 'celebration-particle';
        const size = 4 + Math.random() * 6;
        p.style.width = size + 'px';
        p.style.height = size + 'px';
        const color = colors[Math.floor(Math.random() * colors.length)];
        p.style.backgroundColor = color;
        p.style.left = x + 'px';
        p.style.top = y + 'px';
        p.style.color = color;
        container.appendChild(p);

        const angle = Math.random() * Math.PI * 2;
        const velocity = 80 + Math.random() * 360 * (particleIntensity);
        const dx = Math.cos(angle) * velocity;
        const dy = Math.sin(angle) * velocity;
        const dur = 700 + Math.random() * 1000;

        p.animate([
            { transform: 'translate(0,0) scale(1)', opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.2,0.7,0.2,1)', fill: 'forwards' });

        setTimeout(() => { try { p.remove(); } catch (e) {} }, dur + 50);
    }
}

// Trail Creation - fixed with direct setTimeout instead of nested loops
function createTrail(startX, startY, endX, endY, color, duration, container) {
    const steps = 10;
    const stepDuration = (duration * 1000) / steps;
    
    for (let step = 0; step < steps; step++) {
        const stepDelay = stepDuration * step;
        setTimeout(() => {
            const trail = document.createElement('div');
            trail.className = 'trail';
            const progress = step / steps;
            const x = startX + endX * progress;
            const y = startY + endY * progress;
            const size = 4 * (1 - progress);

            trail.style.width = size + 'px';
            trail.style.height = size + 'px';
            trail.style.left = x + 'px';
            trail.style.top = y + 'px';
            trail.style.backgroundColor = color;
            trail.style.color = color;

            container.appendChild(trail);

            trail.animate([
                { opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(0)' }
            ], {
                duration: 300,
                fill: 'forwards'
            });

            setTimeout(() => { try { trail.remove(); } catch (e) {} }, 300);
        }, stepDelay);
    }
}

// Star Background
function createStars() {
    const starsContainer = document.getElementById('stars');
    if (!starsContainer) return;
    for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';
        star.style.animationDelay = Math.random() * 3 + 's';
        starsContainer.appendChild(star);
    }
}

// Auto celebration loop
function startAutoMode() {
    if (autoInterval) return; // already running
    autoInterval = setInterval(() => {
        if (!autoMode) {
            clearInterval(autoInterval);
            autoInterval = null;
            return;
        }
        createConfetti();
        createFirecrackers();
    }, 3000);
}

function playSound() {
    if (!audioEnabled) return;
    try {
        const ctx = initAudioContext();
        if (!ctx) return;
        
        const now = ctx.currentTime;
        
        // Main celebration tone
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(523.25, now);
        osc1.frequency.exponentialRampToValueAtTime(659.25, now + 0.15);
        
        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0, now + 0.3);
        
        osc1.start(now);
        osc1.stop(now + 0.3);
        
        // Secondary harmonic tone
        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(783.99, now);
        osc2.frequency.exponentialRampToValueAtTime(987.77, now + 0.15);
        
        gain2.gain.setValueAtTime(0.2, now);
        gain2.gain.exponentialRampToValueAtTime(0, now + 0.3);
        
        osc2.start(now);
        osc2.stop(now + 0.3);
        
        // Bass resonance
        const osc3 = ctx.createOscillator();
        const gain3 = ctx.createGain();
        osc3.connect(gain3);
        gain3.connect(ctx.destination);
        
        osc3.type = 'triangle';
        osc3.frequency.setValueAtTime(261.63, now);
        
        gain3.gain.setValueAtTime(0.15, now);
        gain3.gain.exponentialRampToValueAtTime(0, now + 0.25);
        
        osc3.start(now);
        osc3.stop(now + 0.25);
    } catch (e) {
        console.log('Audio error:', e);
    }
}

function playFirecrackerSound() {
    if (!audioEnabled) return;
    try {
        const ctx = initAudioContext();
        if (!ctx) return;
        
        for (let burst = 0; burst < 3; burst++) {
            setTimeout(() => {
                const burstTime = ctx.currentTime;
                
                // White noise burst (main crackle)
                const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
                const noiseData = noiseBuffer.getChannelData(0);
                for (let i = 0; i < noiseBuffer.length; i++) {
                    noiseData[i] = Math.random() * 2 - 1;
                }
                
                const noiseSource = ctx.createBufferSource();
                noiseSource.buffer = noiseBuffer;
                
                const noiseGain = ctx.createGain();
                noiseSource.connect(noiseGain);
                noiseGain.connect(ctx.destination);
                
                noiseGain.gain.setValueAtTime(0.4, burstTime);
                noiseGain.gain.exponentialRampToValueAtTime(0.01, burstTime + 0.1);
                
                noiseSource.start(burstTime);
                noiseSource.stop(burstTime + 0.1);
                
                // Pitch component (boom sound)
                const pitchOsc = ctx.createOscillator();
                const pitchGain = ctx.createGain();
                pitchOsc.connect(pitchGain);
                pitchGain.connect(ctx.destination);
                
                pitchOsc.type = 'sine';
                const baseFreq = 150 + Math.random() * 100;
                pitchOsc.frequency.setValueAtTime(baseFreq, burstTime);
                pitchOsc.frequency.exponentialRampToValueAtTime(50, burstTime + 0.12);
                
                pitchGain.gain.setValueAtTime(0.25, burstTime);
                pitchGain.gain.exponentialRampToValueAtTime(0, burstTime + 0.12);
                
                pitchOsc.start(burstTime);
                pitchOsc.stop(burstTime + 0.12);
                
                // High-frequency pop
                const popOsc = ctx.createOscillator();
                const popGain = ctx.createGain();
                popOsc.connect(popGain);
                popGain.connect(ctx.destination);
                
                popOsc.type = 'square';
                popOsc.frequency.setValueAtTime(400 + Math.random() * 200, burstTime);
                popOsc.frequency.exponentialRampToValueAtTime(200, burstTime + 0.08);
                
                popGain.gain.setValueAtTime(0.15, burstTime);
                popGain.gain.exponentialRampToValueAtTime(0, burstTime + 0.08);
                
                popOsc.start(burstTime);
                popOsc.stop(burstTime + 0.08);
            }, burst * 120);
        }
    } catch (e) {
        console.log('Audio error:', e);
    }
}

function playOpeningSound() {
    if (!audioEnabled) return;
    try {
        const ctx = initAudioContext();
        if (!ctx) return;
        
        const now = ctx.currentTime;
        
        // Opening chord - three notes played together
        const notes = [
            { freq: 523.25, duration: 0.8 },   // C5
            { freq: 659.25, duration: 0.8 },   // E5
            { freq: 783.99, duration: 0.8 }    // G5
        ];
        
        notes.forEach((note) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.freq, now);
            
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.25, now + 0.1);
            gain.gain.linearRampToValueAtTime(0.25, now + note.duration - 0.1);
            gain.gain.exponentialRampToValueAtTime(0.01, now + note.duration);
            
            osc.start(now);
            osc.stop(now + note.duration);
        });
    } catch (e) {
        console.log('Audio error:', e);
    }
}

// Initialize - Auto play on load
window.addEventListener('load', function() {
    createStars();
    document.addEventListener('click', initAudioContext);
    document.addEventListener('touchstart', initAudioContext);
    
    // Delay initial sounds to ensure audio context is ready
    setTimeout(() => {
        // Try autoplay first; if blocked show overlay and wait for user
        tryAutoplayOnLoad().then(() => {
            // on success, continue auto celebrations
            playSound();
            createConfetti();
            createFirecrackers();
            startAutoMode();
        }).catch(() => {
            // autoplay blocked — overlay visible, wire play button
            const playBtn = document.getElementById('playBtn');
            if (playBtn) {
                playBtn.addEventListener('click', dramaticPlay);
            }
            // also allow clicking anywhere to start
            const handler = () => {
                dramaticPlay();
                createConfetti();
                createFirecrackers();
                startAutoMode();
                document.removeEventListener('click', handler);
            };
            document.addEventListener('click', handler, { once: true });
        });
    }, 100);
});