// FitTrack - Dashboard

const METRICS = {
    steps: { label: "Steps", unit: "steps" },
    activity: { label: "Activity", unit: "min" },
    water: { label: "Water", unit: "ml" },
    sleep: { label: "Sleep", unit: "hrs" },
    workouts: { label: "Workouts", unit: "done" }
};

const STARTER_PLAN = [
    { name: "Light Cardio", category: "Cardio", duration: 20 },
    { name: "Stretching", category: "Flexibility", duration: 10 },
    { name: "Walking", category: "Cardio", duration: 15 }
];

const CATEGORY_ICONS = {
    Cardio: "🏃", Strength: "🏋️", Flexibility: "🧘", Sports: "⚽", Recovery: "🌿"
};

let chartMetric = "steps";

const byId = id => document.getElementById(id);
const format = number => number.toLocaleString("en-IN", { maximumFractionDigits: 1 });

// ---------- Header ----------

function renderHeader() {
    const now = new Date();
    byId("today").textContent = now.toLocaleDateString("en-IN", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
    });

    const hour = now.getHours();
    const greeting = hour < 12 ? "Good morning"
        : hour < 17 ? "Good afternoon" : "Good evening";
    const { name } = Fit.getSettings();
    byId("greeting").textContent = name ? `${greeting}, ${name}.` : `${greeting}.`;

    byId("streakCount").textContent = Fit.streak();
}

// ---------- Overview cards ----------

function renderStats() {
    const today = Fit.summarise([Fit.dateKey()])[0];
    const { goals } = Fit.getSettings();

    for (const metric of Object.keys(METRICS)) {
        const value = today[metric];
        const goal = goals[metric];
        byId(metric + "Count").textContent = format(value);

        const bar = byId(metric + "Bar");
        bar.max = goal;
        bar.value = Math.min(value, goal);

        byId(metric + "Goal").textContent = value >= goal
            ? `Goal of ${format(goal)} reached ✓`
            : `${format(goal - value)} to go of ${format(goal)}`;
    }

    byId("activityNote").textContent = today.workoutMinutes
        ? `Includes ${format(today.workoutMinutes)} min from workouts`
        : "Completed workouts are added automatically";

    const weights = Fit.getWeights();
    const latest = weights.at(-1);
    byId("weightCount").textContent = latest ? format(latest.kg) : "–";
    byId("weightNote").textContent = latest
        ? `Logged ${Fit.parseKey(latest.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
        : "Not logged yet";

    document.querySelectorAll("[data-log]").forEach(button => {
        if (Number(button.dataset.amount) < 0) {
            button.disabled = Fit.getLog(button.dataset.log) === 0;
        }
    });
    document.querySelectorAll("[data-reset]").forEach(button => {
        button.disabled = Fit.getLog(button.dataset.reset) === 0;
    });
}

document.querySelectorAll("[data-log]").forEach(button => {
    button.addEventListener("click", () => {
        const metric = button.dataset.log;
        Fit.setLog(metric, Fit.getLog(metric) + Number(button.dataset.amount));
        UI.refresh();
    });
});

document.querySelectorAll("[data-reset]").forEach(button => {
    button.addEventListener("click", () => {
        const metric = button.dataset.reset;
        const day = Fit.dateKey();
        const previous = Fit.getLog(metric, day);
        Fit.setLog(metric, 0, day);
        UI.refresh();
        UI.toast(
            `${METRICS[metric].label} log cleared`,
            () => Fit.setLog(metric, previous, day)
        );
    });
});

// ---------- Today's workouts ----------

function renderWorkouts() {
    const today = Fit.dateKey();
    const list = Fit.getWorkouts().filter(workout =>
        workout.completed ? workout.completedOn === today : workout.date === today
    );
    const box = byId("todayWorkouts");
    const done = list.filter(workout => workout.completed).length;
    byId("planTag").textContent = list.length ? `${done} of ${list.length} done` : "No plan yet";
    box.replaceChildren();

    if (list.length === 0) {
        const empty = UI.el("div", "empty");
        empty.append(UI.el("p", "muted", "Nothing planned for today."));

        const starter = UI.el("button", "primary-btn", "Use starter plan");
        starter.type = "button";
        starter.addEventListener("click", () => {
            STARTER_PLAN.forEach(item => Fit.addWorkout({ ...item, date: today }));
            UI.refresh();
        });

        const plan = UI.el("a", "secondary-btn", "Plan my own");
        plan.href = "workouts.html";

        const actions = UI.el("div", "form-actions");
        actions.append(starter, plan);
        empty.append(actions);
        box.append(empty);
        return;
    }

    list.forEach(workout => {
        const row = UI.el("div", "workout-item");

        const icon = UI.el("div", "exercise-icon", CATEGORY_ICONS[workout.category] || "💪");
        icon.setAttribute("aria-hidden", "true");

        const info = UI.el("div", "exercise-info");
        info.append(
            UI.el("h3", "", workout.name),
            UI.el("p", "", `${workout.category} · ${workout.duration} minutes`)
        );

        const button = UI.el(
            "button",
            workout.completed ? "complete-btn done" : "complete-btn",
            workout.completed ? "Completed ✓" : "Complete"
        );
        button.type = "button";
        button.setAttribute("aria-pressed", String(workout.completed));
        button.setAttribute("aria-label", `${workout.name}: completed`);
        button.addEventListener("click", () => {
            Fit.toggleWorkout(workout.id);
            UI.refresh();
        });

        row.append(icon, info);
        if (!workout.completed) {
            const start = UI.el("a", "complete-btn", "Start");
            start.href = "session.html?id=" + encodeURIComponent(workout.id);
            start.setAttribute("aria-label", `Start timer: ${workout.name}`);
            row.append(start);
        }
        row.append(button);
        box.append(row);
    });
}

// ---------- Insights from the last two weeks ----------

function average(days, metric) {
    const values = days.map(day => day[metric]).filter(Boolean);
    // Fewer than three days is too little to say anything about.
    if (values.length < 3) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function insights() {
    const { goals } = Fit.getSettings();
    const days = Fit.lastDays(15);
    const active = days.slice(-7).reduce((sum, day) => sum + day.activity, 0);
    // Averages leave out today because it is not finished yet.
    const recent = days.slice(7, 14);
    const before = days.slice(0, 7);

    const movement = active >= 150
        ? `${format(active)} active minutes in 7 days. You have met the 150 minutes a week recommended for adults.`
        : `${format(active)} of the 150 active minutes a week recommended for adults. ${format(150 - active)} to go.`;

    const steps = average(recent, "steps");
    const oldSteps = average(before, "steps");
    let stepText = "Log steps on 3 or more days to see your daily average.";
    if (steps !== null) {
        stepText = `You averaged ${format(Math.round(steps))} steps a day.`;
        if (oldSteps !== null) {
            const change = Math.round((steps - oldSteps) / oldSteps * 100);
            stepText += change === 0 ? " That is level with the week before."
                : ` That is ${Math.abs(change)}% ${change > 0 ? "up" : "down"} on the week before.`;
        }
    }

    const sleep = average(recent, "sleep");
    let sleepText = "Log sleep on 3 or more days to see your average.";
    if (sleep !== null) {
        sleepText = `You averaged ${format(sleep)} hours a night. ` + (sleep >= goals.sleep
            ? "You are meeting your goal."
            : `Going to bed about ${Math.max(5, Math.round((goals.sleep - sleep) * 12) * 5)} minutes earlier would meet your goal.`);
    }

    return [["Movement", movement], ["Steps", stepText], ["Sleep", sleepText]];
}

function renderInsights() {
    byId("insights").replaceChildren(...insights().map(([title, text]) => {
        const card = UI.el("div", "card insight");
        card.append(UI.el("h3", "", title), UI.el("p", "muted", text));
        return card;
    }));
}

// ---------- Weekly chart ----------

function renderChart() {
    const days = Fit.lastDays(7);
    const goal = Fit.getSettings().goals[chartMetric];
    const { label, unit } = METRICS[chartMetric];
    const values = days.map(day => day[chartMetric]);
    const top = Math.max(goal, ...values);

    document.querySelectorAll("[data-metric]").forEach(button => {
        const active = button.dataset.metric === chartMetric;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });

    const bars = days.map((day, index) => {
        const value = values[index];
        const date = Fit.parseKey(day.key);
        const isToday = index === days.length - 1;
        const wrap = UI.el("div", "bar-wrap");
        wrap.setAttribute("role", "listitem");
        wrap.setAttribute("aria-label",
            `${date.toLocaleDateString("en-IN", { weekday: "long" })}: ${format(value)} ${unit}`);

        const track = UI.el("div", "bar-track");
        const bar = UI.el("div", value >= goal ? "bar goal-met" : "bar");
        bar.style.height = `${value / top * 100}%`;
        track.append(bar);

        wrap.append(
            UI.el("span", "bar-value", value ? format(value) : "–"),
            track,
            UI.el("span", isToday ? "bar-day today" : "bar-day",
                isToday ? "Today" : date.toLocaleDateString("en-IN", { weekday: "short" }))
        );
        return wrap;
    });
    byId("chart").className = `chart tone-${chartMetric}`;
    byId("chart").replaceChildren(...bars);

    const total = values.reduce((sum, value) => sum + value, 0);
    const met = values.filter(value => value >= goal).length;
    byId("chartNote").textContent = total === 0
        ? `No ${label.toLowerCase()} logged in the last 7 days.`
        : `Total ${format(total)} ${unit} · goal met on ${met} of 7 days`;
}

document.querySelectorAll("[data-metric]").forEach(button => {
    button.addEventListener("click", () => {
        chartMetric = button.dataset.metric;
        renderChart();
    });
});

UI.start(() => {
    renderHeader();
    renderStats();
    renderWorkouts();
    renderChart();
    renderInsights();
});
