// FitTrack - Step counter page

const byId = id => document.getElementById(id);
const format = (number, digits = 0) =>
    number.toLocaleString("en-IN", { maximumFractionDigits: digits });

const detector = new StepDetector();
const toggle = byId("toggleCounter");
const status = byId("counterStatus");

let counting = false;
let sensorSeen = false;
let sensorTimer;
let wakeLock = null;
let walkSteps = 0;

// ---------- Live counter ----------

function onMotion(event) {
    const force = event.accelerationIncludingGravity;
    if (!force || force.x === null || force.y === null || force.z === null) return;

    if (!sensorSeen) {
        sensorSeen = true;
        clearTimeout(sensorTimer);
        status.textContent = "Counting. Start walking: the count appears after about 6 steps.";
    }

    const steps = detector.add(force.x, force.y, force.z, event.timeStamp);
    if (steps > 0) {
        walkSteps += steps;
        Fit.setLog("steps", Fit.getLog("steps") + steps);
        status.textContent = `Counting. ${format(walkSteps)} steps this walk.`;
        UI.refresh();
    }
}

async function keepScreenOn() {
    try {
        wakeLock = await navigator.wakeLock.request("screen");
        if (!counting) wakeLock.release();
    } catch {
        // Not supported or refused (e.g. low battery): counting still works.
    }
}

async function startCounter() {
    if (!("DeviceMotionEvent" in window) || !window.isSecureContext) {
        status.textContent = window.isSecureContext
            ? "This browser cannot read a motion sensor. Add your steps by hand below."
            : "Phones only share the motion sensor with sites opened over https.";
        return;
    }

    // iPhones ask for permission first.
    if (typeof DeviceMotionEvent.requestPermission === "function") {
        let answer = "denied";
        toggle.disabled = true;
        try {
            answer = await DeviceMotionEvent.requestPermission();
        } catch {
            // Treated the same as a refusal.
        }
        toggle.disabled = false;
        if (answer !== "granted") {
            status.textContent = "Motion access was not allowed, so steps cannot be counted.";
            return;
        }
    }

    counting = true;
    sensorSeen = false;
    walkSteps = 0;
    detector.reset();
    window.addEventListener("devicemotion", onMotion);
    toggle.textContent = "Stop counting";
    status.textContent = "Looking for a motion sensor...";
    keepScreenOn();

    sensorTimer = setTimeout(() => {
        stopCounter("No motion sensor found on this device. Laptops and desktops do not " +
            "have one. Open FitTrack on a phone, or add your steps by hand below.");
    }, 2500);
}

function stopCounter(message) {
    counting = false;
    clearTimeout(sensorTimer);
    window.removeEventListener("devicemotion", onMotion);
    if (wakeLock) wakeLock.release();
    wakeLock = null;
    toggle.textContent = "Start counting";
    status.textContent = message;
}

toggle.addEventListener("click", () => {
    if (counting) {
        stopCounter(`Stopped. ${format(walkSteps)} steps counted on this walk.`);
    } else {
        startCounter();
    }
});

document.addEventListener("visibilitychange", () => {
    if (counting && document.visibilityState === "visible") {
        detector.reset();
        keepScreenOn();
    }
});

// ---------- Adding steps by hand ----------

byId("stepsForm").addEventListener("submit", event => {
    event.preventDefault();
    const day = Fit.dateKey();
    const before = Fit.getLog("steps", day);
    const amount = Number(byId("stepsAmount").value);
    const replace = event.submitter && event.submitter.value === "set";

    Fit.setLog("steps", replace ? amount : before + amount, day);
    event.target.reset();
    UI.refresh();
    UI.toast(
        replace ? `Today set to ${format(amount)} steps` : `${format(amount)} steps added`,
        () => Fit.setLog("steps", before, day)
    );
});

// ---------- Display ----------

UI.start(() => {
    const steps = Fit.getLog("steps");
    const { goals, height } = Fit.getSettings();
    const weight = Fit.getWeights().at(-1);
    const km = Fit.stepsToKm(steps);

    byId("stepsNow").textContent = format(steps);
    byId("stepsGoal").textContent = steps >= goals.steps
        ? `Goal of ${format(goals.steps)} reached ✓`
        : `${format(goals.steps - steps)} to go of ${format(goals.steps)}`;
    byId("ring").style.strokeDasharray = `${Math.min(100, steps / goals.steps * 100)} 100`;

    byId("distance").textContent = format(km, 2);
    byId("distanceNote").textContent = height
        ? "Estimated from your height"
        : "Add your height on the Body page for a closer estimate";
    byId("calories").textContent = weight ? format(km * weight.kg * 0.75) : "–";
    byId("caloriesNote").textContent = weight
        ? "Rough estimate from distance and weight"
        : "Log your weight on the Body page to see this";

    const logged = Fit.lastDays(8).slice(0, 7).map(day => day.steps).filter(Boolean);
    byId("stepsAverage").textContent = logged.length
        ? format(logged.reduce((sum, value) => sum + value, 0) / logged.length)
        : "–";
    byId("averageNote").textContent = logged.length
        ? `Over ${logged.length} logged ${logged.length === 1 ? "day" : "days"} in the past week`
        : "No steps logged in the past week";
});
