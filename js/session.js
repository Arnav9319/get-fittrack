// FitTrack - Workout timer. Time is worked out from the clock, so it stays right
// if the page is reloaded or the phone is locked.

const byId = id => document.getElementById(id);
const workoutId = new URLSearchParams(location.search).get("id");
const workout = Fit.getWorkouts().find(item => item.id === workoutId && !item.completed);

let session = Fit.getSession();
let restEnds = 0;
let goalAnnounced = false;
let audio = null;

const other = session && session.id !== workoutId
    ? Fit.getWorkouts().find(item => item.id === session.id && !item.completed)
    : null;
if (!session || session.id !== workoutId) {
    session = { id: workoutId, elapsed: 0, startedAt: null };
}

const elapsedMs = () =>
    session.elapsed + (session.startedAt ? Math.max(0, Date.now() - session.startedAt) : 0);

function clock(ms) {
    const seconds = Math.floor(ms / 1000);
    const two = value => String(value).padStart(2, "0");
    const hours = Math.floor(seconds / 3600);
    return (hours ? hours + ":" : "") + two(Math.floor(seconds / 60) % 60) + ":" + two(seconds % 60);
}

function beep() {
    if (!audio) return;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.2;
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.4);
}

// Browsers only allow sound after a click.
function allowSound() {
    if (!audio && window.AudioContext) audio = new AudioContext();
    if (audio) audio.resume();
}

function tick() {
    const ms = elapsedMs();
    const goal = workout.duration * 60000;
    byId("timer").textContent = clock(ms);
    byId("timerBar").value = Math.min(ms, goal);

    if (ms >= goal && !goalAnnounced) {
        goalAnnounced = true;
        byId("timerStatus").textContent = "Planned time reached. Well done!";
        if (session.startedAt) beep();
    }

    if (restEnds) {
        const left = restEnds - Date.now();
        byId("rest").textContent = left > 0 ? clock(left + 999) : "Rest over. Go!";
        if (left <= 0) {
            restEnds = 0;
            beep();
        }
    }
}

function pause() {
    session = { id: workoutId, elapsed: elapsedMs(), startedAt: null };
    Fit.saveSession(session);
    byId("startPause").textContent = "Resume";
    tick();
}

function startPause() {
    allowSound();
    byId("finishForm").hidden = true;
    if (session.startedAt) {
        pause();
        return;
    }
    session.startedAt = Date.now();
    Fit.saveSession(session);
    byId("startPause").textContent = "Pause";
    byId("finish").disabled = false;
}

function showTimer() {
    byId("sessionTitle").textContent = workout.name;
    byId("sessionInfo").textContent = `${workout.category} · planned ${workout.duration} minutes`;
    byId("timerBar").max = workout.duration * 60000;
    byId("timerCard").hidden = false;
    byId("startPause").textContent =
        session.startedAt ? "Pause" : session.elapsed ? "Resume" : "Start";
    byId("finish").disabled = elapsedMs() === 0;

    byId("startPause").addEventListener("click", startPause);
    byId("finish").addEventListener("click", () => {
        pause();
        byId("minutes").value = Math.min(600, Math.max(1, Math.round(elapsedMs() / 60000)));
        byId("finishForm").hidden = false;
        byId("minutes").focus();
    });
    byId("finishForm").addEventListener("submit", event => {
        event.preventDefault();
        Fit.updateWorkout(workoutId, {
            duration: Number(byId("minutes").value),
            completed: true,
            completedOn: Fit.dateKey()
        });
        Fit.saveSession(null);
        location.href = "index.html";
    });
    document.querySelectorAll("[data-rest]").forEach(button => {
        button.addEventListener("click", () => {
            allowSound();
            restEnds = Date.now() + Number(button.dataset.rest) * 1000;
            tick();
        });
    });

    tick();
    setInterval(tick, 250);
}

function showMessage(text, linkText, href) {
    const card = byId("messageCard");
    const link = UI.el("a", "primary-btn", linkText);
    link.href = href;
    const actions = UI.el("div", "form-actions");
    actions.append(link);
    card.replaceChildren(UI.el("p", "", text), actions);
    card.hidden = false;
    return actions;
}

UI.start(() => {});

if (!workout) {
    showMessage("This workout is already completed or no longer exists.",
        "Open planner", "workouts.html");
} else if (other) {
    const actions = showMessage(`Your timer for "${other.name}" is still open.`,
        "Go back to it", "session.html?id=" + encodeURIComponent(other.id));
    const discard = UI.el("button", "secondary-btn", "Discard it and continue");
    discard.type = "button";
    discard.addEventListener("click", () => {
        Fit.saveSession(null);
        byId("messageCard").hidden = true;
        showTimer();
    });
    actions.append(discard);
} else {
    showTimer();
}
