// FitTrack - shared data layer, used by every page.
//
// Everything is saved in this browser's localStorage:
//   fittrack_days           { "2027-01-01": { steps, water, activity, sleep } }
//   fittrack_workouts_list  [{ id, name, category, duration, date, completed, completedOn }]
//   fittrack_weights        { "2027-01-01": 70.5 }  (kg)
//   fittrack_session        { id, elapsed, startedAt }  (the open workout timer)
//   fittrack_settings       { name, height, goalWeight,
//                             goals: { steps, water, activity, sleep, workouts } }

const Fit = (() => {
    const KEYS = {
        days: "fittrack_days",
        workouts: "fittrack_workouts_list",
        weights: "fittrack_weights",
        session: "fittrack_session",
        settings: "fittrack_settings"
    };

    const DEFAULT_GOALS = { steps: 8000, water: 2500, activity: 30, sleep: 8, workouts: 1 };
    const DAY_LIMITS = { steps: 100000, water: 20000, activity: 1440, sleep: 24 };
    const GOAL_LIMITS = { steps: 100000, water: 20000, activity: 1440, sleep: 24, workouts: 20 };
    const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

    // ---------- Dates (always the user's local day, not UTC) ----------

    function dateKey(date = new Date()) {
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${date.getFullYear()}-${month}-${day}`;
    }

    function parseKey(key) {
        const [year, month, day] = key.split("-").map(Number);
        return new Date(year, month - 1, day);
    }

    function shiftDay(key, amount) {
        const date = parseKey(key);
        date.setDate(date.getDate() + amount);
        return dateKey(date);
    }

    // ---------- Storage ----------

    const isObject = value =>
        value !== null && typeof value === "object" && !Array.isArray(value);

    function read(key, fallback) {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        try {
            return JSON.parse(raw);
        } catch {
            // Keep the unreadable text so that it is not lost on the next save.
            localStorage.setItem(key + "_unreadable", raw);
            return fallback;
        }
    }

    function write(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function clamp(value, max) {
        const number = Number(value);
        if (!Number.isFinite(number)) return 0;
        return Math.min(max, Math.max(0, number));
    }

    // ---------- Daily log ----------

    function cleanDay(day) {
        const source = isObject(day) ? day : {};
        return {
            steps: Math.round(clamp(source.steps, DAY_LIMITS.steps)),
            water: clamp(source.water, DAY_LIMITS.water),
            activity: clamp(source.activity, DAY_LIMITS.activity),
            sleep: clamp(source.sleep, DAY_LIMITS.sleep)
        };
    }

    function getDays() {
        const days = read(KEYS.days, {});
        return isObject(days) ? days : {};
    }

    function setLog(metric, value, key = dateKey()) {
        const days = getDays();
        const day = cleanDay(days[key]);
        day[metric] = clamp(value, DAY_LIMITS[metric]);
        days[key] = day;
        write(KEYS.days, days);
    }

    function getLog(metric, key = dateKey()) {
        return cleanDay(getDays()[key])[metric];
    }

    // ---------- Workouts ----------

    function newId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    function cleanWorkout(workout) {
        const completed = Boolean(workout.completed);
        const validDate = value => DATE_PATTERN.test(value || "") ? value : "";
        return {
            id: String(workout.id || newId()),
            name: String(workout.name || "Workout").slice(0, 80),
            category: String(workout.category || "Cardio").slice(0, 40),
            duration: Math.max(1, Math.round(clamp(workout.duration, 600))),
            // Workouts from the first version had no date: open ones become today's.
            date: validDate(workout.date) || (completed ? "" : dateKey()),
            completed,
            completedOn: completed ? validDate(workout.completedOn) : ""
        };
    }

    function getWorkouts() {
        const list = read(KEYS.workouts, []);
        return Array.isArray(list) ? list.filter(isObject).map(cleanWorkout) : [];
    }

    function saveWorkouts(list) {
        write(KEYS.workouts, list);
    }

    function addWorkout(details) {
        const workout = cleanWorkout({ ...details, id: newId(), completed: false });
        saveWorkouts([...getWorkouts(), workout]);
        return workout;
    }

    function updateWorkout(id, changes) {
        saveWorkouts(getWorkouts().map(workout =>
            workout.id === id ? cleanWorkout({ ...workout, ...changes }) : workout
        ));
    }

    function toggleWorkout(id) {
        const workout = getWorkouts().find(item => item.id === id);
        if (!workout) return;
        updateWorkout(id, {
            completed: !workout.completed,
            completedOn: workout.completed ? "" : dateKey()
        });
    }

    function removeWorkout(id) {
        const list = getWorkouts();
        const index = list.findIndex(item => item.id === id);
        if (index === -1) return null;
        const [removed] = list.splice(index, 1);
        saveWorkouts(list);
        return removed;
    }

    function restoreWorkout(workout) {
        saveWorkouts([...getWorkouts(), workout]);
    }

    // ---------- Settings ----------

    function cleanSettings(settings) {
        const source = isObject(settings) ? settings : {};
        const savedGoals = isObject(source.goals) ? source.goals : {};
        const goals = {};
        for (const metric of Object.keys(DEFAULT_GOALS)) {
            goals[metric] =
                clamp(savedGoals[metric], GOAL_LIMITS[metric]) || DEFAULT_GOALS[metric];
        }
        return {
            name: String(source.name || "").trim().slice(0, 40),
            height: clamp(source.height, 250),
            goalWeight: clamp(source.goalWeight, 400),
            goals
        };
    }

    const getSettings = () => cleanSettings(read(KEYS.settings, {}));
    // Only the given settings change; the others are kept.
    const saveSettings = changes =>
        write(KEYS.settings, cleanSettings({ ...getSettings(), ...changes }));

    // ---------- Weight ----------

    function cleanWeights(weights) {
        const clean = {};
        for (const [key, kg] of Object.entries(isObject(weights) ? weights : {})) {
            if (DATE_PATTERN.test(key) && clamp(kg, 400) > 0) clean[key] = clamp(kg, 400);
        }
        return clean;
    }

    const readWeights = () => cleanWeights(read(KEYS.weights, {}));

    // Oldest first.
    function getWeights() {
        return Object.entries(readWeights())
            .map(([date, kg]) => ({ date, kg }))
            .sort((a, b) => a.date.localeCompare(b.date));
    }

    const setWeight = (date, kg) => write(KEYS.weights, { ...readWeights(), [date]: kg });

    function removeWeight(date) {
        const weights = readWeights();
        delete weights[date];
        write(KEYS.weights, weights);
    }

    // ---------- Workout timer ----------

    function getSession() {
        const session = read(KEYS.session, null);
        return isObject(session) ? session : null;
    }

    const saveSession = session => write(KEYS.session, session);

    // ---------- Estimates ----------

    // A walking step is about 41% of a person's height; 0.7 m is used without one.
    function stepsToKm(steps) {
        const { height } = getSettings();
        return steps * (height ? height * 0.414 / 100 : 0.7) / 1000;
    }

    // ---------- Totals ----------

    // Active minutes are the minutes logged by hand plus completed workouts.
    function summarise(keys) {
        const days = getDays();
        const workouts = getWorkouts();
        return keys.map(key => {
            const day = cleanDay(days[key]);
            const done = workouts.filter(item => item.completedOn === key);
            const workoutMinutes = done.reduce((sum, item) => sum + item.duration, 0);
            return {
                key,
                steps: day.steps,
                water: day.water,
                sleep: day.sleep,
                activity: day.activity + workoutMinutes,
                workoutMinutes,
                workouts: done.length
            };
        });
    }

    function lastDays(count) {
        const today = dateKey();
        const keys = [];
        for (let i = count - 1; i >= 0; i--) keys.push(shiftDay(today, -i));
        return summarise(keys);
    }

    // Days in a row that met the activity goal. Today only counts once it is met,
    // so an unfinished today does not break the streak.
    function streak() {
        const goal = getSettings().goals.activity;
        const days = lastDays(366).reverse();
        let count = days[0].activity >= goal ? 1 : 0;
        for (const day of days.slice(1)) {
            if (day.activity < goal) break;
            count++;
        }
        return count;
    }

    // ---------- Backup ----------

    function exportData() {
        return {
            app: "FitTrack",
            version: 1,
            days: getDays(),
            workouts: getWorkouts(),
            weights: readWeights(),
            settings: getSettings()
        };
    }

    function importData(data) {
        if (!isObject(data) || data.app !== "FitTrack" ||
            !isObject(data.days) || !Array.isArray(data.workouts)) {
            throw new Error("This is not a FitTrack backup file.");
        }
        const days = {};
        for (const [key, day] of Object.entries(data.days)) {
            if (DATE_PATTERN.test(key)) days[key] = cleanDay(day);
        }
        write(KEYS.days, days);
        saveWorkouts(data.workouts.filter(isObject).map(cleanWorkout));
        write(KEYS.weights, cleanWeights(data.weights));
        write(KEYS.settings, cleanSettings(data.settings));
        saveSession(null);
    }

    // Save ids and dates onto workouts created by the first version.
    if (localStorage.getItem(KEYS.workouts) !== null) saveWorkouts(getWorkouts());

    return {
        GOAL_LIMITS,
        dateKey, parseKey, shiftDay,
        getLog, setLog,
        getWorkouts, addWorkout, updateWorkout, toggleWorkout,
        removeWorkout, restoreWorkout,
        getSettings, saveSettings,
        getWeights, setWeight, removeWeight,
        getSession, saveSession, stepsToKm,
        summarise, lastDays, streak,
        exportData, importData
    };
})();
