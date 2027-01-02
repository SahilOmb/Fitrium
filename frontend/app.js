document.addEventListener("DOMContentLoaded", async () => {
  const API_BASE = "http://127.0.0.1:8000";

  function getAuthToken() {
    return localStorage.getItem("token") || "";
  }

  function applyUserUI(rawName, rawEmail) {
    const clean = (rawName || "User").trim();
    const displayName = clean.charAt(0).toUpperCase() + clean.slice(1);
    const email = (rawEmail ?? localStorage.getItem("fitrium_email") ?? "").trim();

    const userNameEl = document.getElementById("userName");
    const userAvatarEl = document.getElementById("userAvatar");
    const greetingEl = document.getElementById("dashboardGreeting");

    if (userNameEl) userNameEl.textContent = displayName;
    if (userAvatarEl) userAvatarEl.textContent = displayName.charAt(0).toUpperCase();
    if (greetingEl) greetingEl.textContent = `Let's make today count, ${displayName}.`;
    document.querySelectorAll(".user-greeting").forEach((el) => {
      el.textContent = `Let's make today count, ${displayName}.`;
    });

    // Sync My Profile inputs
    const savedProfile = JSON.parse(localStorage.getItem("fitrium_profile") || "{}");
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val ?? "";
    };
    setVal("profileName", savedProfile.name || displayName);
    setVal("profileEmail", savedProfile.email || email);
    setVal("profileAge", savedProfile.age);
    setVal("profileHeight", savedProfile.height);
    setVal("profileWeight", savedProfile.weight);
    if (document.getElementById("profileGoal")) {
      document.getElementById("profileGoal").value = savedProfile.goal || "Build strength";
    }

    // Sync Account Settings display
    const settingsUserEl = document.getElementById("settingsUsername");
    const settingsEmailEl = document.getElementById("settingsEmail");
    if (settingsUserEl) settingsUserEl.textContent = savedProfile.name || displayName;
    if (settingsEmailEl) settingsEmailEl.textContent = savedProfile.email || email || "Not signed in";
  }

  async function loadProfileFromDB() {
    const authToken = localStorage.getItem("token");
    if (!authToken) return;

    try {
      const res = await fetch(`${API_BASE}/profile`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;

      const data = await res.json();
      const profile = {
        name: data.username || "",
        email: data.email || "",
        age: data.age ?? "",
        height: data.height_cm ?? "",
        weight: data.weight_kg ?? "",
        goal: data.fitness_goal || "Build strength",
      };

      localStorage.setItem("fitrium_profile", JSON.stringify(profile));
      if (profile.name) localStorage.setItem("fitrium_user", profile.name);
      if (profile.email) localStorage.setItem("fitrium_email", profile.email);
      applyUserUI(profile.name, profile.email);

      if (profile.age !== "" && document.getElementById("calc-age")) {
        document.getElementById("calc-age").value = profile.age;
      }
      if (profile.height !== "" && document.getElementById("calc-height")) {
        document.getElementById("calc-height").value = profile.height;
      }
      if (profile.weight !== "" && document.getElementById("calc-weight")) {
        document.getElementById("calc-weight").value = profile.weight;
      }
      if (typeof window.calculateAll === "function") {
        window.calculateAll();
      }
    } catch {
      // Keep cached values if backend is temporarily unreachable
    }
  }

  async function loadDashboardActivityFromDB() {
    const authToken = getAuthToken();
    if (!authToken) return;

    const kcalPerRep = {
      squats: 0.32,
      "biceps curls": 0.15,
      "shoulder press": 0.25,
      lunges: 0.3,
      "lateral raises": 0.15,
      "high knees": 0.2,
      plank: 0,
    };

    try {
      const res = await fetch(`${API_BASE}/workout/history`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;

      const data = await res.json();
      const sessions = data.workout_history || [];

      const dayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const repsByDay = [0, 0, 0, 0, 0, 0, 0];

      const now = new Date();
      const mondayOffset = (now.getDay() + 6) % 7;
      const weekStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - mondayOffset
      );
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 7);

      let totalReps = 0;
      let weekReps = 0;
      let weekSessions = 0;
      let monthSeconds = 0;
      let monthCalories = 0;

      sessions.forEach((session) => {
        const dt = session.start_time ? new Date(session.start_time) : null;
        const inThisWeek = dt && dt >= weekStart && dt < weekEnd;
        const inThisMonth =
          dt &&
          dt.getFullYear() === now.getFullYear() &&
          dt.getMonth() === now.getMonth();

        if (inThisWeek) weekSessions++;
        if (inThisMonth) {
          monthSeconds += Number(session.duration_seconds) || 0;
        }

        let sessionReps = 0;
        let sessionCalories = 0;

        (session.exercises || []).forEach((ex) => {
          const exReps = Number(ex.repetitions) || 0;
          const exDur = Number(ex.duration) || 0;
          const key = (ex.exercise_name || "")
            .toLowerCase()
            .replace(/[_-]+/g, " ")
            .trim();

          sessionReps += exReps;
          sessionCalories +=
            key === "plank" ? exDur * 0.06 : exReps * (kcalPerRep[key] ?? 0.2);
        });

        totalReps += sessionReps;
        if (inThisWeek) {
          weekReps += sessionReps;
          repsByDay[(dt.getDay() + 6) % 7] += sessionReps;
        }
        if (inThisMonth) {
          monthCalories += sessionCalories;
        }
      });

      // Update the Mon..Sun bars inside the "Weekly workout activity" card
      const heading = Array.from(document.querySelectorAll("h2, h3, h4")).find(
        (el) => el.textContent.trim().toLowerCase() === "weekly workout activity"
      );
      const chartCard = heading?.closest("section, article, div");

      if (chartCard) {
        const maxReps = Math.max(...repsByDay, 1);

        dayLabels.forEach((label, idx) => {
          const val = repsByDay[idx];
          const pct = val > 0 ? Math.max(10, Math.round((val / maxReps) * 100)) : 4;

          const labelEl = Array.from(chartCard.querySelectorAll("*")).find(
            (el) => el.children.length === 0 && el.textContent.trim() === label
          );
          const col = labelEl?.parentElement;
          if (!col) return;

          col.title = `${label}: ${val} reps`;

          // Find the bar element inside the day column (skipping the label itself)
          const barEl = Array.from(col.children).find(
            (child) => child !== labelEl && child.tagName !== "SPAN"
          );
          if (barEl) {
            barEl.style.height = `${pct}%`;
            barEl.style.opacity = val > 0 ? "1" : "0.28";
          }
        });
      }

      // Update the 4 summary cards above the chart
      const updateStatCard = (title, mainValue, subText) => {
        const label = Array.from(document.querySelectorAll("*")).find(
          (el) =>
            el.children.length === 0 &&
            el.textContent.trim().toLowerCase().startsWith(title.toLowerCase())
        );
        const h3 = label?.parentElement?.querySelector("h3");
        if (h3) {
          h3.innerHTML = `${mainValue} <span>${subText}</span>`;
        }
      };

      const totalWorkouts = Number(data.total_sessions ?? sessions.length);
      const monthHours = (monthSeconds / 3600).toFixed(1);

      updateStatCard("Total workouts", totalWorkouts, `↗ ${weekSessions} this week`);
      updateStatCard("Repetitions", totalReps, `↗ ${weekReps} this week`);
      updateStatCard("Active time", `${monthHours} hrs`, "This month");
      updateStatCard(
        "Calories",
        Math.round(monthCalories).toLocaleString(),
        "Estimated · this month"
      );
    } catch (err) {
      console.error("Could not load dashboard activity:", err);
    }
  }


  // 0. Verify Auth & Display Logged-in User
  if (typeof checkAuth === "function") {
    await checkAuth();
  }


  const token = localStorage.getItem("token");
  if (token) {
    try {
      const res = await fetch(`${API_BASE}/protected-data`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const name = data.username || data.email || "User";
        localStorage.setItem("fitrium_user", name);
        if (data.email) localStorage.setItem("fitrium_email", data.email);
        applyUserUI(name, data.email);
      } else {
        ["token", "fitrium_user", "fitrium_email", "fitrium_profile"].forEach((k) =>
          localStorage.removeItem(k)
        );
        applyUserUI("User", "");
      }
    } catch {
      applyUserUI(localStorage.getItem("fitrium_user") || "User");
    }
  } else {
    applyUserUI(localStorage.getItem("fitrium_user") || "User");
  }

  // 1. Multi-view Navigation & Dashboard Calculators
  const navTriggers = document.querySelectorAll("[data-target]");
  const sections = document.querySelectorAll(".page-section");
  const navItems = document.querySelectorAll(".nav-item");
  const exerciseSelect = document.getElementById("exerciseSelect");

  let latestMetrics = {};

  window.switchCalc = function (mode) {
    const modes = ["bmi", "tdee", "water"];
    modes.forEach((m) => {
      const btn = document.getElementById("btn-" + m);
      const panel = document.getElementById("panel-" + m);
      const active = m === mode;

      if (btn) btn.classList.toggle("active", active);
      if (panel) panel.style.display = active ? "block" : "none";
    });

    const showTdee = mode === "tdee" ? "block" : "none";
    const showWater = mode === "water" ? "block" : "none";

    if (document.getElementById("wrap-age")) document.getElementById("wrap-age").style.display = showTdee;
    if (document.getElementById("wrap-gender")) document.getElementById("wrap-gender").style.display = showTdee;
    if (document.getElementById("wrap-activity")) document.getElementById("wrap-activity").style.display = showTdee;
    if (document.getElementById("wrap-session")) document.getElementById("wrap-session").style.display = showWater;
  };

  window.calculateAll = function () {
    const weight = parseFloat(document.getElementById("calc-weight")?.value) || 0;
    const height = parseFloat(document.getElementById("calc-height")?.value) || 0;
    const age = parseFloat(document.getElementById("calc-age")?.value) || 0;
    const gender = document.getElementById("calc-gender")?.value || "male";
    const activity = parseFloat(document.getElementById("calc-activity")?.value) || 1.2;
    const sessionMins = parseFloat(document.getElementById("calc-session")?.value) || 0;

    // 1. BMI
    const heightM = height / 100;
    const bmi = heightM > 0 ? +(weight / (heightM * heightM)).toFixed(1) : 0;
    let bmiCat = "Normal Weight";
    if (bmi < 18.5) bmiCat = "Underweight";
    else if (bmi >= 25 && bmi < 30) bmiCat = "Overweight";
    else if (bmi >= 30) bmiCat = "Obese";

    if (document.getElementById("res-bmi")) document.getElementById("res-bmi").textContent = bmi;
    if (document.getElementById("res-bmi-cat")) document.getElementById("res-bmi-cat").textContent = `(${bmiCat})`;

    // 2. TDEE & Macros
    const bmr =
      gender === "male"
        ? 10 * weight + 6.25 * height - 5 * age + 5
        : 10 * weight + 6.25 * height - 5 * age - 161;
    const tdee = Math.max(0, Math.round(bmr * activity));
    const protein = Math.round((tdee * 0.3) / 4);
    const carbs = Math.round((tdee * 0.4) / 4);
    const fats = Math.round((tdee * 0.3) / 9);

    if (document.getElementById("res-tdee")) document.getElementById("res-tdee").textContent = tdee;
    if (document.getElementById("res-protein")) document.getElementById("res-protein").textContent = protein + "g";
    if (document.getElementById("res-carbs")) document.getElementById("res-carbs").textContent = carbs + "g";
    if (document.getElementById("res-fats")) document.getElementById("res-fats").textContent = fats + "g";

    // 3. Hydration Target
    const baseWater = +(weight * 0.033).toFixed(2);
    const bonusWater = +((sessionMins / 30) * 0.35).toFixed(2);
    const totalWater = +(baseWater + bonusWater).toFixed(2);

    if (document.getElementById("res-water-base")) document.getElementById("res-water-base").textContent = baseWater;
    if (document.getElementById("res-water-bonus")) document.getElementById("res-water-bonus").textContent = "+" + bonusWater;
    if (document.getElementById("res-water-total")) document.getElementById("res-water-total").textContent = totalWater;

    latestMetrics = { weight, height, age, gender, bmi, tdee, protein, carbs, fats, totalWater };
  };

  window.saveProfileMetrics = async function () {
    const status = document.getElementById("save-status");
    if (status) status.textContent = "Saving to profile...";
    try {
      const res = await fetch("/api/save-metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(latestMetrics),
      });
      if (status) {
        status.textContent = res.ok ? "✓ Saved to MySQL profile!" : "⚠ Backend route not connected yet";
      }
    } catch {
      if (status) {
        status.textContent = "✓ Calculated locally (connect /api/save-metrics to store in MySQL)";
      }
    }
  };

  window.switchCalc("bmi");
  window.calculateAll();
  await loadProfileFromDB();
  await loadDashboardActivityFromDB();


navTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const presetExercise = btn.getAttribute("data-exercise");

      sections.forEach((sec) => sec.classList.remove("active"));
      navItems.forEach((item) => item.classList.remove("active"));

      const targetSection = document.getElementById(targetId);
      if (targetSection) targetSection.classList.add("active");

      const matchingNav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
      if (matchingNav) matchingNav.classList.add("active");

      if (presetExercise && exerciseSelect) {
        exerciseSelect.value = presetExercise;
      }

      if (targetId === "profile" || targetId === "settings") {
        loadProfileFromDB();
      }

      if (targetId === "dashboard") {
        loadDashboardActivityFromDB();
      }

      document.getElementById("sidebar")?.classList.remove("open");
    });
  });

  document.getElementById("menuToggle")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  // 2. Exercise Library Filter + Search

  // ==========================================
  // EXERCISE LIBRARY - LOAD FROM BACKEND
  // ==========================================

  const exerciseGrid = document.getElementById("exerciseGrid");
  const exerciseSearch = document.getElementById("exerciseSearch");
  const filterBtns = document.querySelectorAll(".filter-btn");

  let activeCategory = "all";
  let exerciseCards = [];

  // Map backend exercise names to frontend categories and icons
  const exerciseConfig = {
    "Squats": {
      category: "lower",
      icon: "🏋️",
      thumb: "thumb-green",
      value: "squats"
    },
    "Biceps Curls": {
      category: "upper",
      icon: "💪",
      thumb: "thumb-amber",
      value: "biceps_curls"
    },
    "Shoulder Press": {
      category: "upper",
      icon: "🏋️",
      thumb: "thumb-plum",
      value: "shoulder_press"
    },
    "Lunges": {
      category: "lower",
      icon: "🦵",
      thumb: "thumb-olive",
      value: "lunges"
    },
    "Plank": {
      category: "core",
      icon: "⚡",
      thumb: "thumb-forest",
      value: "plank"
    },
    "Lateral Raises": {
      category: "upper",
      icon: "💪",
      thumb: "thumb-blue",
      value: "lateral_raises"
    },
    "High Knees": {
      category: "lower",
      icon: "🏃",
      thumb: "thumb-green",
      value: "high_knees"
    }
  };

  // Generate exercise cards
  async function loadExercises() {
    try {
      const response = await fetch(`${API_BASE}/exercises`);

      if (!response.ok) {
        throw new Error("Failed to load exercises");
      }

      const data = await response.json();

      if (data.status !== "success") {
        throw new Error("Exercise data unavailable");
      }

      exerciseGrid.innerHTML = "";

      data.exercises.forEach((exercise) => {
        const config = exerciseConfig[exercise.exercise_name];

        if (!config) return;

        const card = document.createElement("article");

        card.className = "exercise-card";
        card.setAttribute("data-category", config.category);

        card.innerHTML = `
        <div class="exercise-thumb ${config.thumb}">
          ${config.icon}
        </div>

        <div class="exercise-body">

<span class="exercise-cat">
  ${config.category === "core" ? "CORE" : config.category.toUpperCase() + " BODY"}
</span>

          <div class="exercise-meta">
            <span>${exercise.difficulty_level}</span>
            <span>${exercise.target_muscle}</span>
          </div>

          <h3>${exercise.exercise_name}</h3>

          <p>${exercise.description}</p>

          <button
            type="button"
            class="exercise-btn"
            data-target="workout"
            data-exercise="${config.value}">
            View exercise →
          </button>

        </div>
      `;

        exerciseGrid.appendChild(card);
      });

      exerciseCards = document.querySelectorAll(".exercise-card");

      applyExerciseFilters();

      console.log("Exercises loaded successfully:", data.total_exercises);

    } catch (error) {
      console.error("Exercise loading error:", error);

      exerciseGrid.innerHTML =
        "<p>Unable to load exercises. Please try again later.</p>";
    }
  }

  // Search and category filtering
  function applyExerciseFilters() {
    const query = (exerciseSearch?.value || "").trim().toLowerCase();

    exerciseCards.forEach((card) => {

      const matchCategory =
        activeCategory === "all" ||
        card.getAttribute("data-category") === activeCategory;

      const matchQuery =
        !query || card.textContent.toLowerCase().includes(query);

      card.style.display =
        matchCategory && matchQuery ? "flex" : "none";
    });
  }

  // Category filter buttons
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {

      filterBtns.forEach((b) => b.classList.remove("active"));

      btn.classList.add("active");

      activeCategory = btn.getAttribute("data-filter");

      applyExerciseFilters();
    });
  });

  // Exercise search
  exerciseSearch?.addEventListener("input", applyExerciseFilters);

  // Load exercises when the page starts
  loadExercises();

  // Handle dynamically generated View Exercise buttons
  exerciseGrid.addEventListener("click", (event) => {

    const btn = event.target.closest(".exercise-btn");

    if (!btn) return;

    const presetExercise = btn.getAttribute("data-exercise");

    // Open AI Live Workout using existing navigation
    const workoutNav = document.querySelector(
      '.nav-item[data-target="workout"]'
    );

    workoutNav?.click();

    // Select the corresponding exercise
    const exerciseSelect = document.getElementById("exerciseSelect");

    if (presetExercise && exerciseSelect) {
      exerciseSelect.value = presetExercise;
    }

  });

  // 3. AI Live Workout Camera & Timer

  const video = document.getElementById("webcam");
  const placeholder = document.getElementById("cameraPlaceholder");
  const startCamBtn = document.getElementById("startCamBtn");
  const stopCamBtn = document.getElementById("stopCamBtn");
  const feedbackText = document.getElementById("formFeedbackText");

  const repCountEl = document.getElementById("repCount");
  const repPercentEl = document.getElementById("repPercent");

  const poseCanvas = document.getElementById("poseCanvas");
  const poseContext = poseCanvas.getContext("2d");

  let stream = null;
  let websocket = null;

  let timerInterval = null;
  let frameInterval = null;
  let secondsElapsed = 0;
  let reps = 0;
  let sendingFrame = false;

  const targetReps = 15;

  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");

  function formatTime(sec) {
    const mins = String(Math.floor(sec / 60)).padStart(2, "0");
    const secs = String(sec % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function updateRepUI() {
    repCountEl.textContent = String(reps).padStart(2, "0");

    const percentage = Math.min(
      100,
      Math.round((reps / targetReps) * 100)
    );

    repPercentEl.textContent = `${percentage}%`;
  }

  startCamBtn?.addEventListener("click", async () => {

    try {
      const exercise = exerciseSelect.value;

      feedbackText.textContent = "Connecting to AI backend...";

      // Connect WebSocket
      websocket = new WebSocket(
        `ws://127.0.0.1:8000/ws/workout/${encodeURIComponent(exercise)}`
      );

      websocket.binaryType = "blob";
      navTriggers
      websocket.onopen = async () => {

        try {
          feedbackText.textContent = "AI connected. Starting camera...";

          // Access webcam
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });

          video.srcObject = stream;
          await video.play();

          video.style.display = "block";
          placeholder.style.display = "none";

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;

          feedbackText.textContent = "AI workout started. Perform your exercise!";

          // Start timer
          timerInterval = setInterval(() => {

            secondsElapsed++;

            const formatted = formatTime(secondsElapsed);

            document.getElementById("sessionDuration").textContent = formatted;

            document.getElementById("cameraTimer").textContent =
              `FITRIUM · LIVE ${formatted}`;

          }, 1000);

          // Stream webcam frames
          frameInterval = setInterval(async () => {

            if (
              websocket.readyState !== WebSocket.OPEN ||
              !video.videoWidth ||
              sendingFrame
            ) {
              return;
            }

            sendingFrame = true;

            try {
              context.drawImage(
                video,
                0,
                0,
                canvas.width,
                canvas.height
              );

              canvas.toBlob(async (blob) => {

                try {
                  const ws = websocket;
                  if (
                    blob &&
                    ws?.readyState === WebSocket.OPEN
                  ) {
                    const frame = await blob.arrayBuffer();
                    if (ws.readyState === WebSocket.OPEN) {
                      ws.send(frame);
                    }
                  }

                } finally {
                  sendingFrame = false;
                }

              }, "image/jpeg", 0.7);

            } catch (error) {
              sendingFrame = false;
              console.error("Frame error:", error);
            }

          }, 150);

        } catch (error) {
          feedbackText.textContent = "Unable to access camera.";
          console.error(error);
          stopWorkoutCamera();
        }
      };

      // Receive AI results
      websocket.onmessage = (event) => {

        // Handle incoming skeleton image
        if (event.data instanceof Blob) {

          const imageURL = URL.createObjectURL(event.data);
          const image = new Image();

          image.onload = () => {

            poseCanvas.width = image.width;
            poseCanvas.height = image.height;

            poseContext.clearRect(
              0,
              0,
              poseCanvas.width,
              poseCanvas.height
            );

            poseContext.drawImage(
              image,
              0,
              0,
              poseCanvas.width,
              poseCanvas.height
            );

            URL.revokeObjectURL(imageURL);
          };

          image.src = imageURL;
          return;
        }

        // Handle exercise result JSON
        const data = JSON.parse(event.data);

        if (data.status === "connected") {
          console.log("AI connected:", data.exercise);
          return;
        }

        if (data.exercise === "Plank") {

          feedbackText.textContent =
            `Plank: ${data.stage} | Duration: ${data.duration}s | Angle: ${data.angle}`;

          return;
        }

        reps = data.reps || 0;

        updateRepUI();

        feedbackText.textContent =
          `Stage: ${data.stage} | ` +
          `Left angle: ${data.left_angle ?? data.angle ?? "N/A"} | ` +
          `Right angle: ${data.right_angle ?? data.angle ?? "N/A"}`;
      };

      websocket.onerror = () => {
        feedbackText.textContent = "WebSocket connection error.";
      };

      websocket.onclose = () => {
        console.log("AI workout disconnected");
      };

    } catch (error) {

      feedbackText.textContent = "Unable to start AI workout.";
      console.error(error);

    }

  });

  // Stop camera and WebSocket
  function stopWorkoutCamera() {

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      stream = null;
    }

    if (frameInterval) {
      clearInterval(frameInterval);
      frameInterval = null;
    }

    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }

    if (websocket) {
      websocket.close();
      websocket = null;
    }

    video.style.display = "none";
    placeholder.style.display = "block";

    poseContext.clearRect(
      0,
      0,
      poseCanvas.width,
      poseCanvas.height
    );

    feedbackText.textContent = "Workout stopped.";

    sendingFrame = false;
  }

  stopCamBtn?.addEventListener("click", stopWorkoutCamera);


  // 4. Workout Controls

  const CALORIES_PER_REP = {
    squats: 0.32,
    biceps_curls: 0.15,
    "biceps curls": 0.15,
    shoulder_press: 0.25,
    "shoulder press": 0.25,
    lunges: 0.3,
    lateral_raises: 0.15,
    "lateral raises": 0.15,
    high_knees: 0.2,
    "high knees": 0.2,
    plank: 0,
  };

  function updateCaloriesUI() {
    const rawKey = (exerciseSelect?.value || "").trim().toLowerCase();
    const calories =
      rawKey === "plank"
        ? +(secondsElapsed * 0.06).toFixed(1)
        : +(reps * (CALORIES_PER_REP[rawKey] ?? 0.2)).toFixed(1);

    document.querySelectorAll("#workoutCalories, #sessionCalories, .workout-summary *").forEach((el) => {
      if (el.children.length === 0 && el.textContent.includes("kcal")) {
        el.textContent = `${calories} kcal`;
      }
    });
  }

  function normalizeExerciseName(name) {
    return (name || "").toLowerCase().replace(/[_-]+/g, " ").trim();
  }

  document.getElementById("resetSessionBtn")?.addEventListener("click", () => {
    reps = 0;
    secondsElapsed = 0;
    updateRepUI();
    updateCaloriesUI();

    document.getElementById("sessionDuration").textContent = "00:00";
    document.getElementById("cameraTimer").textContent =
      "FITRIUM · LIVE PREVIEW 00:00";
  });

  document.getElementById("finishWorkoutBtn")?.addEventListener("click", async () => {
    const selectedExercise = exerciseSelect.value;
    const savedReps = reps;
    const savedDuration = secondsElapsed;
    const savedFeedback = feedbackText.textContent || "";

    stopWorkoutCamera();

    const authToken = getAuthToken();
    if (!authToken) {
      alert("Please log in first so your workout can be saved.");
      return;
    }

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    };
    try {
      // 1. Resolve exercise_id from MySQL exercises table
      const exRes = await fetch(`${API_BASE}/exercises`);
      const exData = await exRes.json();
      const targetName = normalizeExerciseName(selectedExercise);
      const matched = (exData.exercises || []).find(
        (ex) => normalizeExerciseName(ex.exercise_name) === targetName
      );

      if (!matched) {
        alert(`Could not find "${selectedExercise}" in the exercises table.`);
        return;
      }

      // 2. Create row in workout_sessions
      const startRes = await fetch(`${API_BASE}/workout/start`, {
        method: "POST",
        headers,
      });
      const startData = await startRes.json();
      if (!startRes.ok) {
        alert(startData.detail || "Could not start workout session.");
        return;
      }
      const sessionId = startData.session_id;

      // 3. Insert row in workout_details (must run BEFORE /workout/end)
      const detailRes = await fetch(`${API_BASE}/workout/details`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          session_id: sessionId,
          exercise_id: matched.exercise_id,
          repetitions: savedReps,
          sets: 1,
          duration: savedDuration,
          form_feedback: savedFeedback,
        }),
      });
      const detailData = await detailRes.json();
      if (!detailRes.ok) {
        alert(detailData.detail || "Could not save workout details.");
        return;
      }


      // 4. Mark workout_sessions row completed
      await fetch(`${API_BASE}/workout/end/${sessionId}`, {
        method: "POST",
        headers,
      });
      await loadDashboardActivityFromDB();
      feedbackText.textContent = `Saved session #${sessionId} (${savedReps} reps).`;
      alert(`Workout saved! ${savedReps} reps of ${matched.exercise_name} recorded.`);
    } catch (err) {
      console.error("Save workout error:", err);
      alert("Could not reach backend to save workout.");
    }

  });
  // 5. Auth Forms (Login / Signup)
  document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const email = form.querySelector('input[type="email"]').value.trim();
    const password = form.querySelector('input[type="password"]').value;

    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.detail || "Invalid email or password");
      return;
    }

    const userEmail = data.email || email;
    localStorage.setItem("token", data.access_token);
    localStorage.setItem("fitrium_user", data.username);
    localStorage.setItem("fitrium_email", userEmail);
    applyUserUI(data.username, userEmail);
    await loadProfileFromDB();
    document.querySelector('.nav-item[data-target="dashboard"]')?.click();
  });

  document.getElementById("signupForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const username = form.querySelector('input[type="text"]').value.trim();
    const email = form.querySelector('input[type="email"]').value.trim();
    const password = form.querySelector('input[type="password"]').value;

    const res = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.detail || "Could not create account");
      return;
    }
    alert("Account created! You can log in now.");
    form.reset();
  });

  // 6. Dark/Light Theme Toggle, Profile Save & Logout
  document.getElementById("themeToggle")?.addEventListener("change", (e) => {
    document.body.classList.toggle("light-theme", !e.target.checked);
  });

  document.getElementById("profileForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const authToken = localStorage.getItem("token");
    if (!authToken) {
      alert("Session expired. Please log in again.");
      window.location.replace("login.html");
      return;
    }

    const ageVal = document.getElementById("profileAge")?.value;
    const heightVal = document.getElementById("profileHeight")?.value;
    const weightVal = document.getElementById("profileWeight")?.value;

    const payload = {
      username: document.getElementById("profileName")?.value.trim() || "User",
      email: document.getElementById("profileEmail")?.value.trim() || "",
      age: ageVal !== "" ? parseInt(ageVal, 10) : null,
      height_cm: heightVal !== "" ? parseFloat(heightVal) : null,
      weight_kg: weightVal !== "" ? parseFloat(weightVal) : null,
      fitness_goal: document.getElementById("profileGoal")?.value || "Build strength",
    };

    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.status === 401) {
        localStorage.removeItem("token");
        alert("Session expired or invalid. Please log in again.");
        window.location.replace("login.html");
        return;
      }
      if (!res.ok) {
        alert(data.detail || "Could not update profile");
        return;
      }

      await loadProfileFromDB();
      alert("Profile saved to database!");
    } catch {
      alert("Could not reach backend to save profile.");
    }
  });

  document.getElementById("logoutBtn")?.addEventListener("click", () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    clearInterval(timerInterval);
    timerInterval = null;
    if (video) video.style.display = "none";
    if (placeholder) placeholder.style.display = "block";

    ["token", "fitrium_user", "fitrium_email", "fitrium_profile"].forEach((key) => {
      localStorage.removeItem(key);
    });

    window.location.replace("login.html");
  });
});
