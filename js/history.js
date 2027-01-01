// FitTrack - History page: the last 30 days, with a form to correct any day

const byId = id => document.getElementById(id);
const format = number => number.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const DAYS = 30;
const LOGGED = ["steps", "activity", "water", "sleep"];
const COLUMNS = [...LOGGED, "workouts"];

const dayInput = byId("historyDate");

function loadDay() {
    if (!dayInput.value) return;
    LOGGED.forEach(metric => {
        byId("day-" + metric).value = Fit.getLog(metric, dayInput.value);
    });
}

dayInput.addEventListener("change", loadDay);

byId("historyForm").addEventListener("submit", event => {
    event.preventDefault();
    LOGGED.forEach(metric =>
        Fit.setLog(metric, Number(byId("day-" + metric).value), dayInput.value));
    UI.refresh();
    UI.toast("Day updated");
});

UI.start(() => {
    dayInput.max = Fit.dateKey();
    const days = Fit.lastDays(DAYS).reverse();

    COLUMNS.forEach(metric => {
        const values = days.map(day => day[metric]).filter(Boolean);
        const total = values.reduce((sum, value) => sum + value, 0);
        byId("average-" + metric).textContent = metric === "workouts"
            ? format(total)
            : values.length ? format(metric === "sleep"
                ? total / values.length
                : Math.round(total / values.length)) : "–";
    });

    byId("historyRows").replaceChildren(...days.map(day => {
        const label = Fit.parseKey(day.key).toLocaleDateString("en-IN", {
            weekday: "short", day: "numeric", month: "short"
        });
        const row = UI.el("tr");
        row.append(UI.el("td", "", label));
        COLUMNS.forEach(metric =>
            row.append(UI.el("td", "", day[metric] ? format(day[metric]) : "–")));

        const edit = UI.el("button", "secondary-btn", "Edit");
        edit.type = "button";
        edit.setAttribute("aria-label", `Edit ${label}`);
        edit.addEventListener("click", () => {
            dayInput.value = day.key;
            loadDay();
            byId("historyForm").scrollIntoView({ block: "center" });
            byId("day-steps").focus();
        });
        const action = UI.el("td");
        action.append(edit);
        row.append(action);
        return row;
    }));
});

dayInput.value = Fit.dateKey();
loadDay();
