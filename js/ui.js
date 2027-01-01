// FitTrack - interface parts shared by every page:
// messages, the profile window, and keeping the page up to date.

const UI = (() => {
    let refreshPage = () => {};
    let toastTimer;

    // ---------- Helper for building elements safely ----------

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    // ---------- Short messages, with an optional Undo ----------

    const toastBox = el("div", "toast");
    toastBox.setAttribute("role", "status");
    document.body.append(toastBox);

    function toast(message, undo) {
        clearTimeout(toastTimer);
        toastBox.replaceChildren(el("span", "", message));

        if (undo) {
            const button = el("button", "", "Undo");
            button.type = "button";
            button.addEventListener("click", () => {
                undo();
                toastBox.classList.remove("show");
                refresh();
            });
            toastBox.append(button);
        }

        toastBox.classList.add("show");
        toastTimer = setTimeout(
            () => toastBox.classList.remove("show"),
            undo ? 7000 : 3000
        );
    }

    // ---------- Profile, goals and backup ----------

    const dialog = el("dialog", "profile-dialog");
    dialog.setAttribute("aria-labelledby", "profileTitle");
    dialog.innerHTML = `
        <form id="profileForm" class="form">
            <h2 id="profileTitle">Profile and daily goals</h2>

            <label for="profileName">Your name</label>
            <input type="text" id="profileName" maxlength="40" autocomplete="given-name">

            <div class="form-row">
                <div>
                    <label for="goalSteps">Steps</label>
                    <input type="number" id="goalSteps" min="100" step="100" required>
                </div>
                <div>
                    <label for="goalWater">Water (ml)</label>
                    <input type="number" id="goalWater" min="250" step="50" required>
                </div>
                <div>
                    <label for="goalActivity">Activity (min)</label>
                    <input type="number" id="goalActivity" min="1" required>
                </div>
                <div>
                    <label for="goalSleep">Sleep (hrs)</label>
                    <input type="number" id="goalSleep" min="1" step="0.5" required>
                </div>
                <div>
                    <label for="goalWorkouts">Workouts</label>
                    <input type="number" id="goalWorkouts" min="1" required>
                </div>
            </div>

            <div class="form-actions">
                <button type="submit" class="primary-btn">Save</button>
                <button type="button" class="secondary-btn" id="profileClose">Cancel</button>
            </div>

            <h3>Backup</h3>
            <p class="muted">Your data is saved only in this browser. Download a backup
            to keep it safe or move it to another device.</p>
            <div class="form-actions">
                <button type="button" class="secondary-btn" id="exportData">Download backup</button>
                <button type="button" class="secondary-btn" id="importData">Restore backup</button>
                <input type="file" id="importFile" accept=".json,application/json" hidden>
            </div>
        </form>`;
    document.body.append(dialog);

    const find = id => dialog.querySelector("#" + id);
    const goalInputs = {
        steps: find("goalSteps"),
        water: find("goalWater"),
        activity: find("goalActivity"),
        sleep: find("goalSleep"),
        workouts: find("goalWorkouts")
    };

    function openProfile() {
        const settings = Fit.getSettings();
        find("profileName").value = settings.name;
        for (const [metric, input] of Object.entries(goalInputs)) {
            input.max = Fit.GOAL_LIMITS[metric];
            input.value = settings.goals[metric];
        }
        dialog.showModal();
    }

    find("profileForm").addEventListener("submit", event => {
        event.preventDefault();
        const goals = {};
        for (const [metric, input] of Object.entries(goalInputs)) {
            goals[metric] = Number(input.value);
        }
        Fit.saveSettings({ name: find("profileName").value, goals });
        dialog.close();
        refresh();
        toast("Profile saved");
    });

    find("profileClose").addEventListener("click", () => dialog.close());

    find("exportData").addEventListener("click", () => {
        const text = JSON.stringify(Fit.exportData(), null, 2);
        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        const link = el("a");
        link.href = url;
        link.download = `fittrack-backup-${Fit.dateKey()}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    find("importData").addEventListener("click", () => find("importFile").click());

    find("importFile").addEventListener("change", async event => {
        const file = event.target.files[0];
        event.target.value = "";
        if (!file) return;

        let data;
        try {
            data = JSON.parse(await file.text());
        } catch {
            alert("That file could not be read. Choose a FitTrack backup file.");
            return;
        }
        if (!confirm("Replace everything in FitTrack with this backup?")) return;

        try {
            Fit.importData(data);
        } catch (error) {
            alert(error.message);
            return;
        }
        dialog.close();
        refresh();
        toast("Backup restored");
    });

    const profileButton = document.getElementById("profileButton");
    profileButton.addEventListener("click", openProfile);

    function renderProfile() {
        const { name } = Fit.getSettings();
        const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
            .map(word => Array.from(word)[0]).join("").toUpperCase();
        profileButton.querySelector(".avatar").textContent = initials || "FT";
        profileButton.querySelector(".profile-name").textContent = name || "My Profile";
    }

    // ---------- Keeping the page current ----------

    function refresh() {
        renderProfile();
        refreshPage();
    }

    function start(render) {
        refreshPage = render;
        refresh();

        // Another tab changed the data.
        window.addEventListener("storage", refresh);
        // The page came back from the browser's Back button cache.
        window.addEventListener("pageshow", event => {
            if (event.persisted) refresh();
        });

        // A new day began while the page was open.
        let shownDay = Fit.dateKey();
        const checkDay = () => {
            if (Fit.dateKey() !== shownDay) {
                shownDay = Fit.dateKey();
                refresh();
            }
        };
        setInterval(checkDay, 30000);
        document.addEventListener("visibilitychange", checkDay);
    }

    return { el, toast, start, refresh, openProfile };
})();
