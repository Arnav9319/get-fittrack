const exercises = [
    {
        name: "Push-ups",
        category: "Chest",
        level: "Beginner",
        icon: "💪",
        description: "A bodyweight upper-body exercise.",
        instructions: "Keep your body aligned, place your hands slightly wider than shoulder-width, and lower yourself with control. Use a comfortable range of motion."
    },
    {
        name: "Squats",
        category: "Legs",
        level: "Beginner",
        icon: "🦵",
        description: "A basic lower-body movement.",
        instructions: "Stand with feet comfortably apart. Bend your hips and knees, then return to standing with control."
    },
    {
        name: "Plank",
        category: "Core",
        level: "Beginner",
        icon: "🧘",
        description: "A core stability exercise.",
        instructions: "Rest on your forearms and toes, keep your body aligned, and breathe normally."
    },
    {
        name: "Bicep Curls",
        category: "Arms",
        level: "Beginner",
        icon: "🏋️",
        description: "An exercise for the upper arms.",
        instructions: "Hold suitable dumbbells, keep your elbows near your sides, and curl with controlled movement."
    },
    {
        name: "Jumping Jacks",
        category: "Cardio",
        level: "Beginner",
        icon: "🏃",
        description: "A full-body cardio movement.",
        instructions: "Move your feet apart while raising your arms, then return to the starting position at a comfortable pace."
    },
    {
        name: "Lunges",
        category: "Legs",
        level: "Beginner",
        icon: "🦵",
        description: "A lower-body balance exercise.",
        instructions: "Step forward comfortably, bend both knees within a pain-free range, and return to standing."
    },
    {
        name: "Mountain Climbers",
        category: "Core",
        level: "Intermediate",
        icon: "⛰️",
        description: "A dynamic core and cardio exercise.",
        instructions: "Start in a stable high plank position and alternate bringing your knees forward at a controlled pace."
    },
    {
        name: "Tricep Extensions",
        category: "Arms",
        level: "Beginner",
        icon: "💪",
        description: "An upper-arm strengthening exercise.",
        instructions: "Use a suitable resistance, keep your upper arms stable, and extend your elbows with control."
    },
    {
        name: "Walking",
        category: "Cardio",
        level: "Beginner",
        icon: "🚶",
        description: "A simple everyday cardio activity.",
        instructions: "Walk at a comfortable pace, maintain a natural posture, and gradually adjust your pace to your comfort."
    },
    {
        name: "Glute Bridge",
        category: "Legs",
        level: "Beginner",
        icon: "🦵",
        description: "A floor exercise for the hips and glutes.",
        instructions: "Lie on your back with knees bent and feet flat. Lift your hips until your body is straight from shoulders to knees, pause, then lower slowly."
    },
    {
        name: "Incline Push-ups",
        category: "Chest",
        level: "Beginner",
        icon: "💪",
        description: "An easier push-up with raised hands.",
        instructions: "Place your hands on a sturdy, non-slip surface such as a bench. Keep your body straight, lower your chest with control, then press away."
    },
    {
        name: "Bent-over Rows",
        category: "Back",
        level: "Intermediate",
        icon: "🏋️",
        description: "A pulling exercise for the upper back.",
        instructions: "Hinge at your hips with a flat back and hold suitable weights. Pull your elbows back towards your hips, then lower with control."
    },
    {
        name: "Bird Dog",
        category: "Back",
        level: "Beginner",
        icon: "🧘",
        description: "A balance exercise for the back and core.",
        instructions: "Start on your hands and knees. Extend one arm and the opposite leg, keep your hips level, then return and switch sides."
    },
    {
        name: "Hamstring Stretch",
        category: "Flexibility",
        level: "Beginner",
        icon: "🧘",
        description: "A gentle stretch for the back of the legs.",
        instructions: "Sit with one leg straight and the other bent. Lean forward from your hips until you feel a mild stretch. Breathe normally and do not bounce."
    },
    {
        name: "Child's Pose",
        category: "Flexibility",
        level: "Beginner",
        icon: "🌿",
        description: "A resting stretch for the back and hips.",
        instructions: "Kneel, sit back towards your heels, and reach your arms forward on the floor. Relax and breathe slowly."
    }
];

const grid = document.getElementById("exerciseGrid");
const search = document.getElementById("exerciseSearch");
const count = document.getElementById("exerciseCount");

let selectedCategory = "All";

function renderExercises() {

    const query = search.value.trim().toLowerCase();

    const filtered = exercises.filter(exercise => {

        const matchesSearch =
            exercise.name.toLowerCase().includes(query) ||
            exercise.category.toLowerCase().includes(query);

        const matchesCategory =
            selectedCategory === "All" ||
            exercise.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    grid.innerHTML = "";

    count.textContent = filtered.length + (filtered.length === 1 ? " exercise" : " exercises");

    if (filtered.length === 0) {
        grid.innerHTML =
            '<p class="no-results">No exercises found. Try another search.</p>';
        return;
    }

    filtered.forEach(exercise => {

        const card = document.createElement("article");
        card.className = "exercise-card";

        const icon = document.createElement("div");
        icon.className = "exercise-icon";
        icon.textContent = exercise.icon;

        const title = document.createElement("h3");
        title.textContent = exercise.name;

        const meta = document.createElement("div");
        meta.className = "exercise-meta";
        meta.textContent =
            exercise.category + " · " + exercise.level;

        const description = document.createElement("p");
        description.className = "exercise-description";
        description.textContent = exercise.description;

        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "View instructions";

        const instruction = document.createElement("p");
        instruction.textContent = exercise.instructions;

        details.append(summary, instruction);

        const addButton = document.createElement("button");
        addButton.textContent = "Add to Workout";

        addButton.type = "button";
        addButton.setAttribute("aria-label", `Add ${exercise.name} to today's workouts`);

        addButton.addEventListener("click", () => {
            // The planner groups workouts by type rather than by body part.
            const category = ["Cardio", "Flexibility"].includes(exercise.category)
                ? exercise.category
                : "Strength";

            const added = Fit.addWorkout({
                name: exercise.name,
                category,
                duration: 10,
                date: Fit.dateKey()
            });

            UI.toast(
                `${exercise.name} added to today (10 min)`,
                () => Fit.removeWorkout(added.id)
            );
        });

        card.append(
            icon,
            title,
            meta,
            description,
            details,
            addButton
        );

        grid.appendChild(card);
    });
}

search.addEventListener("input", renderExercises);

document.querySelectorAll(".filter-btn").forEach(button => {

    button.addEventListener("click", () => {

        document.querySelectorAll(".filter-btn").forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        selectedCategory = button.dataset.category;

        renderExercises();
    });

});

renderExercises();
UI.start(() => {});
