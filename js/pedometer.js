// FitTrack - step detection from a phone's motion sensor.
//
// Each step makes the total acceleration rise and fall once. The detector removes
// gravity, smooths the signal, and counts one step per rise. Steps only count once
// several arrive at a walking rhythm, so picking up the phone is ignored.

class StepDetector {
    static RISE = 0.8;          // m/s² above average that counts as a step
    static MIN_GAP = 280;       // ms; faster than this is vibration, not a step
    static MAX_GAP = 2000;      // ms; slower than this means walking stopped
    static WARM_UP = 6;         // steps in rhythm needed before counting starts

    constructor() {
        this.reset();
    }

    reset() {
        this.lastTime = null;
        this.lastStep = null;
        this.average = 0;
        this.smooth = 0;
        this.ready = true;
        this.rhythm = 0;
    }

    // Takes one sensor reading and returns how many steps to add (usually 0 or 1).
    add(x, y, z, time) {
        const strength = Math.hypot(x, y, z);

        if (this.lastTime === null || time - this.lastTime > 1000) {
            this.reset();
            this.average = strength;
            this.lastTime = time;
            return 0;
        }

        const elapsed = time - this.lastTime;
        this.lastTime = time;
        this.average += (strength - this.average) * (1 - Math.exp(-elapsed / 800));
        this.smooth += (strength - this.average - this.smooth) * (1 - Math.exp(-elapsed / 60));

        if (this.smooth < 0) this.ready = true;
        if (!this.ready || this.smooth < StepDetector.RISE) return 0;
        this.ready = false;

        const gap = this.lastStep === null ? Infinity : time - this.lastStep;
        if (gap < StepDetector.MIN_GAP) return 0;
        this.lastStep = time;

        this.rhythm = gap <= StepDetector.MAX_GAP ? this.rhythm + 1 : 1;
        if (this.rhythm < StepDetector.WARM_UP) return 0;
        // Include the warm-up steps the moment the rhythm is confirmed.
        return this.rhythm === StepDetector.WARM_UP ? StepDetector.WARM_UP : 1;
    }
}
