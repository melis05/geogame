// =============================================================
// sound.js – tiny 8-bit sound effects with the Web Audio API
// (no sound files: the tones are generated in the browser)
// =============================================================

// CLOSURE: the audio context and the mute setting are private
function createSound(storageKey) {
    let ctx = null;
    let muted = false;
    try { muted = localStorage.getItem(storageKey) === "1"; } catch (e) { /* storage blocked */ }

    function tone(freq, start, duration, type, volume) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || "square";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
        gain.gain.setValueAtTime(volume || 0.06, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + duration);
    }

    // each effect is a short list of [frequency, start, duration, wave]
    const effects = {
        jump:  [[520, 0, 0.08], [780, 0.06, 0.1]],
        fish:  [[660, 0, 0.07], [880, 0.07, 0.07], [1320, 0.14, 0.12]],
        dog:   [[160, 0, 0.12, "sawtooth"], [120, 0.13, 0.18, "sawtooth"]],
        rain:  [[300, 0, 0.1, "triangle"], [220, 0.1, 0.16, "triangle"]],
        cold:  [[1200, 0, 0.05, "triangle"], [1000, 0.06, 0.05, "triangle"], [800, 0.12, 0.08, "triangle"]],
        wrong: [[200, 0, 0.15, "square"]],
        win:   [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.25]],
        lose:  [[392, 0, 0.15], [330, 0.15, 0.15], [262, 0.3, 0.3]],
        badge: [[880, 0, 0.08], [1175, 0.08, 0.08], [1568, 0.16, 0.2]],
        meow:  [[700, 0, 0.12, "triangle"], [950, 0.1, 0.18, "triangle"], [600, 0.26, 0.15, "triangle"]]
    };

    function play(name) {
        if (muted || !effects[name]) return;
        try {
            if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
            if (ctx.state === "suspended") ctx.resume();
            effects[name].forEach(function (t) { tone(t[0], t[1], t[2], t[3]); });
        } catch (e) { /* audio not available */ }
    }

    function toggleMute() {
        muted = !muted;
        try { localStorage.setItem(storageKey, muted ? "1" : "0"); } catch (e) { /* ignore */ }
        return muted;
    }

    function isMuted() { return muted; }

    return { play, toggleMute, isMuted };
}
