// FitTrack - Workout planner

const form = document.getElementById("workoutForm");
const workoutList = document.getElementById("workoutList");
const formTitle = document.getElementById("formTitle");
const submitButton = document.getElementById("submitWorkout");
const cancelButton = document.getElementById("cancelEdit");
const fields = {
    name: document.getElementById("workoutName"),
    category: document.getElementById("category"),
    duration: document.getElementById("duration"),
    date: document.getElementById("workoutDate")
};

let editingId = null;

function describeDate(key) {
    const today = Fit.dateKey();
    if (!key) return "";
    if (key === today) return "Today";
    if (key === Fit.shiftDay(today, 1)) return "Tomorrow";
    if (key === Fit.shiftDay(today, -1)) return "Yesterday";
    return Fit.parseKey(key).toLocaleDateString("en-IN", {
        weekday: "short", day: "numeric", month: "short", year: "numeric"
    });
}

// ---------- Add and edit form ----------

function stopEditing() {
    editingId = null;
    form.reset();
    fields.date.value = Fit.dateKey();
    formTitle.textContent = "Add New Workout";
    submitButton.textContent = "+ Add Workout";
    cancelButton.hidden = true;
}

function startEditing(workout) {
    editingId = workout.id;
    fields.name.value = workout.name;

    const known = Array.from(fields.category.options)
        .some(option => option.value === workout.category);
    if (!known) fields.category.add(new Option(workout.category));
    fields.category.value = workout.category;

    fields.duration.value = workout.duration;
    fields.date.value = workout.date;
    formTitle.textContent = "Edit Workout";
    submitButton.textContent = "Save Changes";
    cancelButton.hidden = false;
    form.scrollIntoView({ block: "center" });
    fields.name.focus();
}

form.addEventListener("submit", event => {
    event.preventDefault();

    const name = fields.name.value.trim();
    if (!name) {
        fields.name.value = "";
        fields.name.reportValidity();
        return;
    }

    const details = {
        name,
        category: fields.category.value,
        duration: Number(fields.duration.value),
        date: fields.date.value
    };

    if (editingId) {
        Fit.updateWorkout(editingId, details);
        UI.toast("Workout updated");
    } else {
        Fit.addWorkout(details);
        UI.toast(`${name} added for ${describeDate(details.date)}`);
    }

    stopEditing();
    UI.refresh();
});

cancelButton.addEventListener("click", stopEditing);

// ---------- Schedule ----------

function actionButton(text, name, onClick) {
    const button = UI.el("button", "secondary-btn", text);
    button.type = "button";
    button.setAttribute("aria-label", `${text}: ${name}`);
    button.addEventListener("click", onClick);
    return button;
}

function workoutCard(workout) {
    const card = UI.el("article", "workout-entry card");
    if (workout.completed) card.classList.add("is-done");

    const when = workout.completed
        ? ["Completed", describeDate(workout.completedOn)].filter(Boolean).join(" · ")
        : describeDate(workout.date);

    const info = UI.el("div", "workout-info");
    info.append(
        UI.el("h3", "", workout.name),
        UI.el("p", "muted", `${workout.category} · ${workout.duration} minutes`),
        UI.el("p", "workout-when", when)
    );

    const actions = UI.el("div", "workout-actions");
    if (!workout.completed) {
        const start = UI.el("a", "primary-btn", "Start");
        start.href = "session.html?id=" + encodeURIComponent(workout.id);
        start.setAttribute("aria-label", `Start timer: ${workout.name}`);
        actions.append(start);
    }
    actions.append(
        actionButton(workout.completed ? "Mark not done" : "Mark complete", workout.name, () => {
            Fit.toggleWorkout(workout.id);
            UI.refresh();
        })
    );

    if (!workout.completed) {
        actions.append(actionButton("Edit", workout.name, () => startEditing(workout)));
    }

    actions.append(actionButton("Delete", workout.name, () => {
        const removed = Fit.removeWorkout(workout.id);
        if (editingId === workout.id) stopEditing();
        UI.refresh();
        if (removed) {
            UI.toast(`${removed.name} deleted`, () => Fit.restoreWorkout(removed));
        }
    }));

    card.append(info, actions);
    return card;
}

function render() {
    const today = Fit.dateKey();
    const all = Fit.getWorkouts();
    const open = all.filter(workout => !workout.completed)
        .sort((a, b) => a.date.localeCompare(b.date));
    const done = all.filter(workout => workout.completed)
        .sort((a, b) => b.completedOn.localeCompare(a.completedOn));

    const groups = [
        ["Missed", open.filter(workout => workout.date < today)],
        ["Today", open.filter(workout => workout.date === today)],
        ["Upcoming", open.filter(workout => workout.date > today)],
        ["Completed", done]
    ];

    workoutList.replaceChildren();

    if (all.length === 0) {
        workoutList.append(
            UI.el("p", "muted", "No workouts added yet. Create your first one!")
        );
        return;
    }

    groups.filter(([, list]) => list.length > 0).forEach(([title, list]) => {
        const group = UI.el("div", "workout-group");
        group.append(UI.el("h3", "group-title", `${title} (${list.length})`));
        group.append(...list.map(workoutCard));
        workoutList.append(group);
    });
}

stopEditing();
UI.start(render);
