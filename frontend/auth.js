const API_URL = "http://127.0.0.1:8001";
const REDIRECT_PAGE = "index.html";
const LOGIN_PAGE = "login.html";

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const formTitle = document.getElementById("formTitle");
const toggleLink = document.getElementById("toggleLink");
const statusText = document.getElementById("status");

// 1. Toggle between Login and Register views
toggleLink?.addEventListener("click", (e) => {
  e.preventDefault();
  statusText.innerText = "";
  const isLoginVisible = loginForm.style.display !== "none";

  if (isLoginVisible) {
    loginForm.style.display = "none";
    registerForm.style.display = "block";
    formTitle.innerText = "Register";
    toggleLink.innerText = "Already have an account? Login";
  } else {
    registerForm.style.display = "none";
    loginForm.style.display = "block";
    formTitle.innerText = "Login";
    toggleLink.innerText = "Don't have an account? Register";
  }
});

// 2. Handle Register
registerForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("regUsername").value;
  const email = document.getElementById("regEmail").value;
  const password = document.getElementById("regPassword").value;

  const response = await fetch(`${API_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, email, password }),
  });

  const data = await response.json();

  if (response.ok) {
    statusText.innerText = "Account created! Switching to login...";
    setTimeout(() => toggleLink.click(), 1000);
  } else {
    statusText.innerText = data.detail || "Registration failed";
  }
});

// 3. Handle Login
loginForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("loginEmail").value;
  const password = document.getElementById("loginPassword").value;

  const response = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (response.ok) {
    localStorage.setItem("token", data.access_token);
    const username = data.username || email.split("@")[0];
    localStorage.setItem("fitrium_user", username);
    localStorage.setItem("fitrium_email", data.email || email);
    window.location.replace(REDIRECT_PAGE);
  } else {
    statusText.innerText = data.detail || "Login failed";
  }
});

// 4. Protect index.html & Logout
async function checkAuth() {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.replace(LOGIN_PAGE);
    return;
  }

  const response = await fetch(`${API_URL}/protected-data`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    logout();
    return;
  }

  if (response.ok) {
    const userData = await response.json();
    if (userData.username) {
      localStorage.setItem("fitrium_user", userData.username);
    }
    if (userData.email) {
      localStorage.setItem("fitrium_email", userData.email);
    }
  }
}

function logout() {
  ["token", "fitrium_token", "fitrium_user", "fitrium_email", "fitrium_profile"].forEach((key) => {
    localStorage.removeItem(key);
  });
  window.location.replace(LOGIN_PAGE);
}

window.addEventListener("pageshow", (event) => {
  if (event.persisted && !localStorage.getItem("token") && !document.getElementById("loginForm")) {
    window.location.replace(LOGIN_PAGE);
  }
});
