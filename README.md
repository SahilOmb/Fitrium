<div align="center">
  <h1>Fitrium</h1>

  <p>
    <strong>Responsive fitness &amp; nutrition tracker</strong><br />
    Structured workout logging, pose-assisted exercise tracking, and daily macro targets in one clean dashboard.
  </p>

  <p>
    <a href="https://github.com">
      <img
        src="https://hitscounter.dev/api/hit?url=https%3A%2F%2Fgithub.com%2FSahilOmb%2FFitrium%2Fedit%2Fmain%2FREADME.md&label=Repo+Views&icon=graph-up-arrow&color=%23198754&message=&style=for-the-badge&tz=UTC"
        alt="Repo Views"
        height="26"
      />
    </a>
  </p>
</div>

## Problem Statement

In today's fast-paced digital world, maintaining correct exercise posture is challenging for individuals working out without professional supervision. Many users struggle to count their repetitions accurately and may unknowingly practice incorrect form, leading to severe joint stress, muscle strains, or long-term injuries.

Traditional health applications focus mainly on manually logging static metric entries rather than providing live corrective training loops. Therefore, there is a need for an interactive platform that helps users analyze their body positioning through safe real-time feedback, algorithmic repetition tracking, and immediate audio-visual coaching indicators.

## Key Features

- **Pose-Assisted Exercise Tracking:** Uses MediaPipe (`pose_landmarker_lite.task`) to analyze live body positioning and joint alignment during workouts.
- **Algorithmic Repetition Counting:** Tracks completed reps and hold durations automatically based on movement range rather than manual taps.
- **Real-Time Audio-Visual Coaching:** Surfaces immediate posture cues and form alerts while you train.
- **Structured Workout Logging:** Records exercises, sets, reps, and session history in a unified log.
- **Daily Macro Targets & Dashboard:** Tracks daily nutrition goals alongside workout progress in a responsive web interface.
- **Session & Camera Lifecycle Controls:** Cleanly shuts down active camera streams and clears session state on logout.

<h2>📸 Application Preview</h2>

<table width="100%">
  <tr>
    <td width="50%" align="center" valign="top">
      <a href="frontend/assets/Screenshot%202026-12-26%20200524.png">
        <img src="frontend/assets/Screenshot%202026-12-26%20200524.png" alt="Fitrium Home" width="100%" />
      </a>
      <br />
      <sub><strong>Home</strong> — Landing view &amp; core features</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <a href="frontend/assets/Screenshot%202026-12-26%20200629.png">
        <img src="frontend/assets/Screenshot%202026-12-26%20200629.png" alt="Fitrium Training Overview Dashboard" width="100%" />
      </a>
      <br />
      <sub><strong>Training Overview Dashboard</strong> — Activity stats &amp; calculators</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center" valign="top">
      <a href="frontend/assets/Screenshot%202026-12-26%20202056.png">
        <img src="frontend/assets/Screenshot%202026-12-26%20202056.png" alt="Fitrium AI Live Workout" width="85%" />
      </a>
      <br />
      <sub><strong>AI Live Workout &amp; Form Feedback</strong> — Webcam view, rep counter &amp; posture cues</sub>
    </td>
  </tr>
</table>



## Supported Exercises

- Bicep Curls (`backend/exercises/curl.py`)
- High Knees (`backend/exercises/high_knees.py`)
- Lateral Raises (`backend/exercises/lateral_raises.py`)
- Lunges (`backend/exercises/lunges.py`)
- Plank (`backend/exercises/plank.py`)
- Shoulder Press (`backend/exercises/shoulder_press.py`)
- Squats (`backend/exercises/squat.py`)

## Project Structure

```text
Fitrium/
├── backend/
│   ├── exercises/
│   │   ├── curl.py                    # Bicep curl form & rep logic
│   │   ├── high_knees.py              # High knees form & rep logic
│   │   ├── lateral_raises.py          # Lateral raise form & rep logic
│   │   ├── lunges.py                  # Lunge form & rep logic
│   │   ├── plank.py                   # Plank posture & hold timer logic
│   │   ├── shoulder_press.py          # Shoulder press form & rep logic
│   │   └── squat.py                   # Squat form & rep logic
│   ├── models/
│   │   └── pose_landmarker_lite.task  # MediaPipe pose landmarker model
│   ├── .gitignore
│   ├── database.py                    # Database connection and queries
│   ├── exercise_manager.py            # Exercise routing and session state
│   ├── main.py                        # Backend server entry point
│   ├── pose_detector.py               # Pose landmark detection pipeline
│   ├── requirements.txt               # Python dependencies
│   ├── Verify.py                      # Verification script
│   └── test_*.py                      # Standalone exercise & pose test scripts
├── frontend/
│   ├── assets/
│   │   ├── ft-favicon.png
│   │   ├── image_29e715ba.png
│   │   ├── istockphoto-479009182-612x612.jpg
│   │   └── wallpaperfitrium.jpg
│   ├── app.js                         # Dashboard and workout tracker logic
│   ├── auth.js                        # Login and session handling
│   ├── index.html                     # Main dashboard page
│   ├── login.html                     # Login page
│   ├── main.js                        # Core frontend interactions
│   └── style.css                      # Responsive layout and styling
├── first.html                         # Landing page
└── README.md
```

## Getting Started

<div width="50%" align="center">
      <img src="frontend/assets/Screenshot%202026-12-26%20202621.png" alt="Fitrium Register Page" width="100%" /><br />
      <strong>Account Registration</strong>
</div>

### Prerequisites

- Python 3.12 (or Python 3.9+)
- A modern browser with webcam permission enabled
- Git

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com
   cd Fitrium
   ```

2. **Set up a Python virtual environment**

   ```bash
   python -m venv .venv
   # Windows (CMD)
   .venv\Scripts\activate
   # Windows (Git Bash)
   source .venv/Scripts/activate
   # macOS / Linux
   source .venv/bin/activate
   ```

3. **Install backend dependencies**

   ```bash
   pip install -r backend/requirements.txt
   ```

4. **Configure environment variables**

   Create `backend/.env` with your local database and app settings (keep `.env` listed in `backend/.gitignore` so secrets are never committed).

5. **Run the backend server**

   ```bash
   cd backend
   python main.py
   ```

6. **Open the frontend**

   Serve `first.html`, `frontend/login.html`, or `frontend/index.html` through a local static server (such as VS Code Live Server) so webcam access works reliably in the browser.

## Usage

1. Open `frontend/login.html` and sign in to sync your profile and daily macro targets.
2. On `frontend/index.html`, pick one of the 7 supported exercises and grant webcam access.
3. Follow the live audio-visual form cues as reps or plank hold times are tracked automatically.
4. End the workout or log out to record the session and release the camera stream.

## Disclaimer

Pose-assisted feedback is meant for general fitness guidance and does not replace a certified coach, physical therapist, or medical advice. Stop immediately if you feel sharp joint or nerve pain.
