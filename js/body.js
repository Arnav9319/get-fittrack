// FitTrack - Body and weight page

const byId = id => document.getElementById(id);
const format = number => number.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const shortDate = key => Fit.parseKey(key).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric"
});
const bmiOf = (kg, height) => kg / (height / 100) ** 2;

const CHART_DAYS = 90;

// ---------- Forms ----------

byId("weightForm").addEventListener("submit", event => {
    event.preventDefault();
    Fit.setWeight(byId("weightDate").value, Number(byId("weightKg").value));
    byId("weightKg").value = "";
    byId("weightDate").value = Fit.dateKey();
    UI.refresh();
    UI.toast("Weight saved");
});

function loadDetails() {
    const { height, goalWeight } = Fit.getSettings();
    byId("height").value = height || "";
    byId("goalWeight").value = goalWeight || "";
}

byId("detailsForm").addEventListener("submit", event => {
    event.preventDefault();
    Fit.saveSettings({
        height: Number(byId("height").value),
        goalWeight: Number(byId("goalWeight").value)
    });
    UI.refresh();
    UI.toast("Details saved");
});

// ---------- Summary ----------

function bmiLabel(bmi) {
    if (bmi < 18.5) return "Below the healthy range (18.5 to 24.9)";
    if (bmi < 25) return "In the healthy range (18.5 to 24.9)";
    return "Above the healthy range (18.5 to 24.9)";
}

function renderSummary(weights) {
    const { height, goalWeight } = Fit.getSettings();
    const latest = weights.at(-1);

    byId("currentWeight").textContent = latest ? format(latest.kg) : "–";
    byId("currentNote").textContent = latest
        ? `Logged ${shortDate(latest.date)}` : "Log your first weight below";

    const change = latest ? latest.kg - weights[0].kg : 0;
    byId("weightChange").textContent = weights.length > 1
        ? (change > 0 ? "+" : change < 0 ? "−" : "") + format(Math.abs(change)) : "–";
    byId("changeNote").textContent = weights.length > 1
        ? `Since ${shortDate(weights[0].date)}` : "Needs at least two entries";

    byId("goalDistance").textContent = latest && goalWeight
        ? format(Math.abs(latest.kg - goalWeight)) : "–";
    byId("goalNote").textContent = goalWeight
        ? `Goal weight ${format(goalWeight)} kg` : "Set a goal weight below";

    const bmi = latest && height ? bmiOf(latest.kg, height) : 0;
    byId("bmi").textContent = bmi ? format(bmi) : "–";
    byId("bmiNote").textContent = bmi ? bmiLabel(bmi) : "Needs your height and weight";

    byId("goalWarning").hidden =
        !(height && goalWeight && bmiOf(goalWeight, height) < 18.5);
}

// ---------- Weight chart ----------

function svg(tag, attributes, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    if (text !== undefined) node.textContent = text;
    return node;
}

function renderWeightChart(weights) {
    const box = byId("weightChart");
    const from = Fit.shiftDay(Fit.dateKey(), -CHART_DAYS);
    const points = weights.filter(item => item.date >= from);
    box.replaceChildren();

    if (points.length < 2) {
        box.append(UI.el("p", "muted",
            `Log your weight on two different days to see your trend (last ${CHART_DAYS} days).`));
        return;
    }

    const { goalWeight } = Fit.getSettings();
    const width = Math.max(260, box.clientWidth);
    const height = 240;
    const edge = { top: 16, right: 16, bottom: 28, left: 42 };

    const values = points.map(item => item.kg);
    if (goalWeight) values.push(goalWeight);
    const range = Math.max(...values) - Math.min(...values);
    const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find(size => range / size <= 4) || 200;
    const low = Math.floor(Math.min(...values) / step) * step - step;
    const high = Math.ceil(Math.max(...values) / step) * step + step;

    const time = key => Fit.parseKey(key).getTime();
    const start = time(points[0].date);
    const end = time(points.at(-1).date);
    const x = key => edge.left +
        (time(key) - start) / (end - start) * (width - edge.left - edge.right);
    const y = kg => edge.top +
        (high - kg) / (high - low) * (height - edge.top - edge.bottom);

    const chart = svg("svg", {
        width, height, role: "img",
        "aria-label": `Weight from ${format(points[0].kg)} kg on ${shortDate(points[0].date)} ` +
            `to ${format(points.at(-1).kg)} kg on ${shortDate(points.at(-1).date)}`
    });

    for (let kg = low; kg <= high + step / 100; kg += step) {
        chart.append(
            svg("line", { class: "grid-line", x1: edge.left, x2: width - edge.right, y1: y(kg), y2: y(kg) }),
            svg("text", { class: "axis-text", x: edge.left - 8, y: y(kg) + 4, "text-anchor": "end" }, format(kg))
        );
    }
    chart.append(
        svg("text", { class: "axis-text", x: edge.left, y: height - 6 }, shortDate(points[0].date)),
        svg("text", { class: "axis-text", x: width - edge.right, y: height - 6, "text-anchor": "end" },
            shortDate(points.at(-1).date))
    );

    if (goalWeight) {
        chart.append(
            svg("line", { class: "goal-line", x1: edge.left, x2: width - edge.right, y1: y(goalWeight), y2: y(goalWeight) }),
            svg("text", { class: "axis-text", x: width - edge.right, y: y(goalWeight) - 6, "text-anchor": "end" }, "Goal")
        );
    }

    chart.append(svg("polyline", {
        class: "weight-line",
        points: points.map(item => `${x(item.date)},${y(item.kg)}`).join(" ")
    }));
    const last = points.at(-1);
    chart.append(svg("circle", { class: "weight-dot", cx: x(last.date), cy: y(last.kg), r: 4 }));

    // Hover or touch: show the nearest entry.
    const guide = svg("line", { class: "guide-line", y1: edge.top, y2: height - edge.bottom, visibility: "hidden" });
    const dot = svg("circle", { class: "weight-dot", r: 5, visibility: "hidden" });
    const tip = UI.el("div", "chart-tip");
    tip.hidden = true;
    chart.append(guide, dot);

    chart.addEventListener("pointermove", event => {
        const pointer = event.clientX - chart.getBoundingClientRect().left;
        const near = points.reduce((best, item) =>
            Math.abs(x(item.date) - pointer) < Math.abs(x(best.date) - pointer) ? item : best);
        guide.setAttribute("x1", x(near.date));
        guide.setAttribute("x2", x(near.date));
        dot.setAttribute("cx", x(near.date));
        dot.setAttribute("cy", y(near.kg));
        guide.setAttribute("visibility", "visible");
        dot.setAttribute("visibility", "visible");
        tip.hidden = false;
        tip.replaceChildren(
            UI.el("strong", "", `${format(near.kg)} kg`),
            UI.el("span", "muted", shortDate(near.date))
        );
        tip.style.left = `${Math.min(Math.max(x(near.date), 60), width - 60)}px`;
    });
    chart.addEventListener("pointerleave", () => {
        guide.setAttribute("visibility", "hidden");
        dot.setAttribute("visibility", "hidden");
        tip.hidden = true;
    });

    box.append(chart, tip);
}

// ---------- Entries ----------

function renderEntries(weights) {
    const rows = [...weights].reverse().map(item => {
        const row = UI.el("tr");
        const remove = UI.el("button", "secondary-btn", "Delete");
        remove.type = "button";
        remove.setAttribute("aria-label", `Delete weight from ${shortDate(item.date)}`);
        remove.addEventListener("click", () => {
            Fit.removeWeight(item.date);
            UI.refresh();
            UI.toast("Weight deleted", () => Fit.setWeight(item.date, item.kg));
        });
        const action = UI.el("td");
        action.append(remove);
        row.append(UI.el("td", "", shortDate(item.date)), UI.el("td", "", `${format(item.kg)} kg`), action);
        return row;
    });
    byId("weightRows").replaceChildren(...rows);
    byId("entries").hidden = rows.length === 0;
}

function render() {
    const weights = Fit.getWeights();
    byId("weightDate").max = Fit.dateKey();
    renderSummary(weights);
    renderWeightChart(weights);
    renderEntries(weights);
}

byId("weightDate").value = Fit.dateKey();
loadDetails();
UI.start(render);

let resizeTimer;
window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderWeightChart(Fit.getWeights()), 150);
});
