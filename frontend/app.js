document.addEventListener("DOMContentLoaded", () => {
  // 1. Multi-view Navigation
  const navTriggers = document.querySelectorAll("[data-target]");
  const sections = document.querySelectorAll(".page-section");
  const navItems = document.querySelectorAll(".nav-item");

  navTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      sections.forEach((sec) => sec.classList.remove("active"));
      navItems.forEach((item) => item.classList.remove("active"));

      const targetSection = document.getElementById(targetId);
      if (targetSection) targetSection.classList.add("active");

      const matchingNav = document.querySelector(`.nav-item[data-target="${targetId}"]`);
      if (matchingNav) matchingNav.classList.add("active");

      document.getElementById("sidebar").classList.remove("open");
    });
  });

  // Mobile sidebar toggle
  document.getElementById("menuToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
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

  startCamBtn.addEventListener("click", async () => {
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

  stopCamBtn.addEventListener("click", () => {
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

  document.getElementById("addRepBtn").addEventListener("click", () => {
    reps++;
    updateRepUI();
  });

  document.getElementById("resetSessionBtn").addEventListener("click", () => {
    reps = 0;
    secondsElapsed = 0;
    updateRepUI();
    document.getElementById("sessionDuration").textContent = "00:00";
    document.getElementById("cameraTimer").textContent = "FITRIUM · LIVE PREVIEW 00:00";
  });

  document.getElementById("finishWorkoutBtn").addEventListener("click", () => {
    alert(`Workout saved! ${reps} reps of ${document.getElementById("exerciseSelect").value} completed.`);
  });

  // 5. Dark/Light Theme Toggle & Form Handlers
  document.getElementById("themeToggle").addEventListener("change", (e) => {
    document.body.classList.toggle("light-theme", !e.target.checked);
  });

  document.getElementById("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    alert("Profile details updated!");
  });

  document.getElementById("loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    document.querySelector('.nav-item[data-target="dashboard"]').click();
  });

  document.getElementById("signupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    document.querySelector('.nav-item[data-target="dashboard"]').click();
  });
});
 