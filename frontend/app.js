document.addEventListener("DOMContentLoaded", async () => {
    // 0. Verify Auth & Display Logged-in User
  if (typeof checkAuth === "function") {
    await checkAuth();
  }

  const savedName = localStorage.getItem("fitrium_user") || "User";
  const displayName = savedName.charAt(0).toUpperCase() + savedName.slice(1);

  const userNameEl = document.getElementById("userName");
  const userAvatarEl = document.getElementById("userAvatar");
  const greetingEl = document.getElementById("dashboardGreeting");

  if (userNameEl) userNameEl.textContent = displayName;
  if (userAvatarEl) userAvatarEl.textContent = displayName.charAt(0).toUpperCase();
  if (greetingEl) greetingEl.textContent = `Let's make today count, ${displayName}.`;

  

  // 1. Multi-view Navigation
  const navTriggers = document.querySelectorAll("[data-target]");
  const sections = document.querySelectorAll(".page-section");
  const navItems = document.querySelectorAll(".nav-item");

  let latestMetrics = {};

  window.switchCalc = function (mode) {
    const modes = ["bmi", "tdee", "water"];
    modes.forEach((m) => {
      const btn = document.getElementById("btn-" + m);
      const panel = document.getElementById("panel-" + m);
      const active = m === mode;

      if (btn) {
        btn.style.background = active ? "#a3e635" : "rgba(163, 230, 53, 0.12)";
        btn.style.color = active ? "#0f172a" : "#a3e635";
      }
      if (panel) {
        panel.style.display = active ? "block" : "none";
      }
    });

    document.getElementById("wrap-age").style.display = mode === "tdee" ? "block" : "none";
    document.getElementById("wrap-gender").style.display = mode === "tdee" ? "block" : "none";
    document.getElementById("wrap-activity").style.display = mode === "tdee" ? "block" : "none";
    document.getElementById("wrap-session").style.display = mode === "water" ? "block" : "none";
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
    status.textContent = "Saving to profile...";
    try {
      const res = await fetch("/api/save-metrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(latestMetrics),
      });
      status.textContent = res.ok ? "✓ Saved to MySQL profile!" : "⚠ Backend route not connected yet";
    } catch (e) {
      status.textContent = "✓ Calculated locally (connect /api/save-metrics to store in MySQL)";
    }
  };

  // Run initial metrics calculation directly
  window.calculateAll();

  navTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      sections.forEach((sec) => sec.classList.remove("active"));
      navItems.forEach((item) => item.classList.remove("active"));

      const targetSection = document.getElementById(targetId);
      if (targetSection) targetSection.classList.add("active");

      const matchingNav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
      if (matchingNav) matchingNav.classList.add("active");

      document.getElementById("sidebar")?.classList.remove("open");
    });
  });

  // Mobile sidebar toggle
  document.getElementById("menuToggle")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  // 2. Exercise Library Filter
  const filterBtns = document.querySelectorAll(".filter-btn");
  const exerciseCards = document.querySelectorAll(".exercise-card");

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");

      const category = btn.getAttribute("data-filter");
      exerciseCards.forEach((card) => {
        const match = category === "all" || card.getAttribute("data-category") === category;
        card.style.display = match ? "block" : "none";
      });
    });
  });

  // 3. AI Live Workout Camera & Timer
  const video = document.getElementById("webcam");
  const placeholder = document.getElementById("cameraPlaceholder");
  const startCamBtn = document.getElementById("startCamBtn");
  const stopCamBtn = document.getElementById("stopCamBtn");
  const feedbackText = document.getElementById("formFeedbackText");

  let stream = null;
  let timerInterval = null;
  let secondsElapsed = 0;

  function formatTime(sec) {
    const mins = String(Math.floor(sec / 60)).padStart(2, "0");
    const secs = String(sec % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  }

  startCamBtn?.addEventListener("click", async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true });
      video.srcObject = stream;
      video.style.display = "block";
      placeholder.style.display = "none";
      feedbackText.textContent = "Camera active. Ready to stream frames to Flask + MediaPipe backend.";

      if (!timerInterval) {
        timerInterval = setInterval(() => {
          secondsElapsed++;
          const formatted = formatTime(secondsElapsed);
          document.getElementById("sessionDuration").textContent = formatted;
          document.getElementById("cameraTimer").textContent = `FITRIUM · LIVE PREVIEW ${formatted}`;
        }, 1000);
      }
    } catch (err) {
      feedbackText.textContent = "Camera access denied or unavailable in this browser.";
    }
  });

  stopCamBtn?.addEventListener("click", () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
    video.style.display = "none";
    placeholder.style.display = "block";
    clearInterval(timerInterval);
    timerInterval = null;
    feedbackText.textContent = "Camera stopped.";
  });

  // 4. Demo Rep Counter
  let reps = 0;
  const targetReps = 15;
  const repCountEl = document.getElementById("repCount");
  const repPercentEl = document.getElementById("repPercent");
  const caloriesEl = document.getElementById("sessionCalories");

  function updateRepUI() {
    repCountEl.textContent = String(reps).padStart(2, "0");
    const pct = Math.min(100, Math.round((reps / targetReps) * 100));
    repPercentEl.textContent = `${pct}%`;
    caloriesEl.textContent = `${Math.round(reps * 0.4)} kcal`;
  }

  document.getElementById("addRepBtn")?.addEventListener("click", () => {
    reps++;
    updateRepUI();
  });

  document.getElementById("resetSessionBtn")?.addEventListener("click", () => {
    reps = 0;
    secondsElapsed = 0;
    updateRepUI();
    document.getElementById("sessionDuration").textContent = "00:00";
    document.getElementById("cameraTimer").textContent = "FITRIUM · LIVE PREVIEW 00:00";
  });

  document.getElementById("finishWorkoutBtn")?.addEventListener("click", () => {
    alert(`Workout saved! ${reps} reps of ${document.getElementById("exerciseSelect").value} completed.`);
  });

  // 5. Dark/Light Theme Toggle & Profile Form Handler
  document.getElementById("themeToggle")?.addEventListener("change", (e) => {
    document.body.classList.toggle("light-theme", !e.target.checked);
  });

  document.getElementById("profileForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    alert("Profile details updated!");
  });
});
