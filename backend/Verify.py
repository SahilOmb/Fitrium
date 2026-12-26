from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Depends, Header, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from passlib.context import CryptContext
import jwt
import os
from dotenv import load_dotenv

from database import get_db

import cv2
import numpy as np

from pose_detector import PoseDetector
from exercise_manager import ExerciseManager
import mysql.connector

load_dotenv()

# --- Configuration ---
SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = "HS256"

app = FastAPI()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# --- CORS Setup ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Schemas ---
class UserRegister(BaseModel):
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    email: str
    password: str

class WorkoutDetail(BaseModel):
    session_id: int
    exercise_id: int
    repetitions: int
    sets: int
    duration: int
    form_feedback: str = ""

class UserProgress(BaseModel):
    weight: float
    notes: str = None

class UserProfileUpdate(BaseModel):
    username: str
    email: str
    age: int | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    fitness_goal: str | None = None


class UserSettings(BaseModel):
    theme: str = "Light"
    notifications: bool = True

# --- Authentication Helpers ---
def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict, expires_minutes: int = 60) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=expires_minutes)
    to_encode.update({"exp": expire})

    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_current_user(authorization: str = Header(None)):

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Missing or invalid token"
        )

    token = authorization.split(" ")[1]

    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")

    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


# --- API Routes ---

@app.post("/register")
def register(user: UserRegister):

    db = get_db()
    cursor = db.cursor()

    try:
        hashed = hash_password(user.password)

        cursor.execute(
            "INSERT INTO users (username, email, password_hash) VALUES (%s, %s, %s)",
            (user.username, user.email, hashed)
        )

        db.commit()

        return {"message": "User registered successfully"}

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=400,
            detail="Email or username already exists"
        )

    finally:
        cursor.close()
        db.close()


@app.post("/login")
def login(user: UserLogin):

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute(
            "SELECT * FROM users WHERE email = %s",
            (user.email,)
        )

        db_user = cursor.fetchone()

    finally:
        cursor.close()
        db.close()

    if not db_user or not verify_password(
        user.password,
        db_user["password_hash"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    token = create_access_token({
        "sub": db_user["email"],
        "user_id": db_user["id"],
        "username": db_user["username"]
    })

    return {
        "access_token": token,
        "token_type": "bearer",
        "username": db_user["username"],
        "email": db_user["email"]
    }




@app.get("/exercises")
def get_exercises():

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        cursor.execute("SELECT * FROM exercises")
        exercises = cursor.fetchall()

        return {
            "status": "success",
            "total_exercises": len(exercises),
            "exercises": exercises
        }

    except Exception as e:
        return {"error": str(e)}

    finally:
        cursor.close()
        db.close()

@app.get("/exercises/{exercise_id}")
def get_exercise_by_id(exercise_id: int):

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        query = "SELECT * FROM exercises WHERE exercise_id = %s"
        cursor.execute(query, (exercise_id,))

        exercise = cursor.fetchone()

        if exercise is None:
            return {
                "status": "error",
                "message": "Exercise not found"
            }

        return {
            "status": "success",
            "exercise": exercise
        }

    except Exception as e:
        return {"error": str(e)}

    finally:
        cursor.close()
        db.close()

@app.get("/exercises/search/{exercise_name}")
def search_exercise(exercise_name: str):

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        query = """
        SELECT * FROM exercises
        WHERE exercise_name LIKE %s
        """

        cursor.execute(query, (f"%{exercise_name}%",))

        exercises = cursor.fetchall()

        if not exercises:
            return {
                "status": "error",
                "message": "No exercises found"
            }

        return {
            "status": "success",
            "total_results": len(exercises),
            "exercises": exercises
        }

    except Exception as e:
        return {"error": str(e)}

    finally:
        cursor.close()
        db.close()

@app.post("/workout/start")
def start_workout(authorization: str = Header(...)):

    # Check Bearer token
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization header"
        )

    token = authorization.split(" ")[1]

    # Decode JWT token
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid token payload"
            )

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401,
            detail="Token has expired"
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    # Connect to database
    db = get_db()
    cursor = db.cursor()

    try:
        query = """
        INSERT INTO workout_sessions (user_id)
        VALUES (%s)
        """

        cursor.execute(query, (user_id,))
        db.commit()

        session_id = cursor.lastrowid

        return {
            "status": "success",
            "message": "Workout session started successfully",
            "session_id": session_id,
            "user_id": user_id
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        cursor.close()
        db.close()

@app.post("/workout/end/{session_id}")
def end_workout(session_id: int, authorization: str = Header(...)):

    # Validate Bearer token
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header")

    token = authorization.split(" ")[1]

    # Decode JWT
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")

    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        # Find the active session belonging to this user
        cursor.execute(
            """
            SELECT * FROM workout_sessions
            WHERE session_id = %s AND user_id = %s
            """,
            (session_id, user_id)
        )

        session = cursor.fetchone()

        if session is None:
            raise HTTPException(status_code=404, detail="Workout session not found")

        if session["end_time"] is not None:
            raise HTTPException(status_code=400, detail="Workout already completed")

        end_time = datetime.now()
        start_time = session["start_time"]

        duration = int((end_time - start_time).total_seconds())

        # Update workout session
        cursor.execute(
            """
            UPDATE workout_sessions
            SET end_time = %s, duration_seconds = %s
            WHERE session_id = %s
            """,
            (end_time, duration, session_id)
        )

        db.commit()

        return {
            "status": "success",
            "message": "Workout completed successfully",
            "session_id": session_id,
            "duration_seconds": duration
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

    finally:
        cursor.close()
        db.close()

@app.post("/workout/details")
def save_workout_details(
    data: WorkoutDetail,
    authorization: str = Header(...)
):
    # Validate authorization header
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization header"
        )

    token = authorization.split(" ", 1)[1]

    # Decode JWT token
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")

    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    db = get_db()
    cursor = db.cursor()

    try:
        # Check whether workout session belongs to logged-in user
        cursor.execute(
            """
            SELECT session_id, end_time
            FROM workout_sessions
            WHERE session_id = %s AND user_id = %s
            """,
            (data.session_id, user_id)
        )

        session = cursor.fetchone()

        if session is None:
            raise HTTPException(
                status_code=404,
                detail="Workout session not found"
            )

        if session[1] is not None:
            raise HTTPException(
                status_code=400,
                detail="Workout session already completed"
            )

        # Check whether exercise exists
        cursor.execute(
            """
            SELECT exercise_id
            FROM exercises
            WHERE exercise_id = %s
            """,
            (data.exercise_id,)
        )

        exercise = cursor.fetchone()

        if exercise is None:
            raise HTTPException(
                status_code=404,
                detail="Exercise not found"
            )

        # Insert workout details
        query = """
        INSERT INTO workout_details
        (
            session_id,
            exercise_id,
            repetitions,
            sets,
            duration,
            form_feedback
        )
        VALUES (%s, %s, %s, %s, %s, %s)
        """

        cursor.execute(
            query,
            (
                data.session_id,
                data.exercise_id,
                data.repetitions,
                data.sets,
                data.duration,
                data.form_feedback
            )
        )

        db.commit()

        return {
            "status": "success",
            "message": "Workout details saved successfully",
            "detail_id": cursor.lastrowid,
            "session_id": data.session_id,
            "exercise_id": data.exercise_id
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        cursor.close()
        db.close()

@app.get("/workout/history")
def get_workout_history(
    authorization: str = Header(...)
):
    # Validate authorization header
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization header"
        )

    token = authorization.split(" ", 1)[1]

    # Decode JWT token
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")

    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

    db = get_db()
    cursor = db.cursor(dictionary=True)

    try:
        query = """
        SELECT
            ws.session_id,
            ws.start_time,
            ws.end_time,
            ws.duration_seconds,
            e.exercise_name,
            wd.repetitions,
            wd.sets,
            wd.duration,
            wd.form_feedback

        FROM workout_sessions ws

        LEFT JOIN workout_details wd
            ON ws.session_id = wd.session_id

        LEFT JOIN exercises e
            ON wd.exercise_id = e.exercise_id

        WHERE ws.user_id = %s

        ORDER BY ws.start_time DESC
        """

        cursor.execute(query, (user_id,))
        records = cursor.fetchall()

        # Group exercises by session ID
        history = {}

        for row in records:

            session_id = row["session_id"]

            if session_id not in history:
                history[session_id] = {
                    "session_id": session_id,
                    "start_time": row["start_time"],
                    "end_time": row["end_time"],
                    "duration_seconds": row["duration_seconds"],
                    "exercises": []
                }

            # Add exercise only if one exists
            if row["exercise_name"] is not None:
                history[session_id]["exercises"].append({
                    "exercise_name": row["exercise_name"],
                    "repetitions": row["repetitions"],
                    "sets": row["sets"],
                    "duration": row["duration"],
                    "form_feedback": row["form_feedback"]
                })

        return {
            "status": "success",
            "total_sessions": len(history),
            "workout_history": list(history.values())
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        cursor.close()
        db.close()

@app.post("/progress")
def add_progress(
    progress: UserProgress,
    authorization: str = Header(...)
):
    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor()

    query = """
        INSERT INTO user_progress (user_id, weight, notes)
        VALUES (%s, %s, %s)
    """

    values = (
        user_id,
        progress.weight,
        progress.notes
    )

    cursor.execute(query, values)
    db.commit()

    progress_id = cursor.lastrowid

    cursor.close()
    db.close()

    return {
        "status": "success",
        "message": "Progress recorded successfully",
        "progress_id": progress_id,
        "user_id": user_id,
        "weight": progress.weight
    }

@app.get("/progress")
def get_progress(authorization: str = Header(...)):

    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor(dictionary=True)

    query = """
        SELECT progress_id, weight, recorded_date, notes, created_at
        FROM user_progress
        WHERE user_id = %s
        ORDER BY recorded_date DESC
    """

    cursor.execute(query, (user_id,))
    records = cursor.fetchall()

    cursor.close()
    db.close()

    return {
        "status": "success",
        "total_records": len(records),
        "progress_history": records
    }

@app.get("/progress/compare")
def compare_progress(authorization: str = Header(...)):

    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor(dictionary=True)

    query = """
        SELECT weight, recorded_date
        FROM user_progress
        WHERE user_id = %s
        ORDER BY recorded_date DESC, progress_id DESC
        LIMIT 2
    """

    cursor.execute(query, (user_id,))
    records = cursor.fetchall()

    cursor.close()
    db.close()

    if len(records) < 2:
        raise HTTPException(
            status_code=400,
            detail="At least two progress records are required for comparison"
        )

    current = records[0]
    previous = records[1]

    difference = float(current["weight"]) - float(previous["weight"])

    return {
        "status": "success",
        "previous_weight": float(previous["weight"]),
        "current_weight": float(current["weight"]),
        "weight_difference": round(difference, 2),
        "message": (
            "Weight decreased" if difference < 0
            else "Weight increased" if difference > 0
            else "Weight remained the same"
        )
    }




@app.get("/protected-data")
def protected_route(current_user: dict = Depends(get_current_user)):
    return {
        "message": f"Welcome {current_user.get('username', current_user['sub'])}!",
        "user_id": current_user["user_id"],
        "username": current_user.get("username"),
        "email": current_user["sub"],
    }

@app.get("/profile")
def get_profile(current_user: dict = Depends(get_current_user)):
    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT id, username, email, age, height_cm, weight_kg, fitness_goal
            FROM users
            WHERE id = %s
            """,
            (current_user["user_id"],),
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        return row
    finally:
        cursor.close()
        db.close()

@app.put("/profile")
def update_profile(profile: UserProfileUpdate, current_user: dict = Depends(get_current_user)):
    db = get_db()
    cursor = db.cursor()
    try:
        cursor.execute(
            """
            UPDATE users
            SET username = %s,
                email = %s,
                age = %s,
                height_cm = %s,
                weight_kg = %s,
                fitness_goal = %s
            WHERE id = %s
            """,
            (
                profile.username,
                profile.email,
                profile.age,
                profile.height_cm,
                profile.weight_kg,
                profile.fitness_goal,
                current_user["user_id"],
            ),
        )
        db.commit()
        return {"message": "Profile updated", "profile": profile.model_dump()}
    except mysql.connector.IntegrityError:
        raise HTTPException(status_code=400, detail="Username or email already in use")
    finally:
        cursor.close()
        db.close()


@app.post("/settings")
def create_settings(
    settings: UserSettings,
    authorization: str = Header(...)
):
    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor()

    # Check whether settings already exist
    cursor.execute(
        "SELECT setting_id FROM user_settings WHERE user_id = %s",
        (user_id,)
    )

    existing = cursor.fetchone()

    if existing:
        cursor.close()
        db.close()
        raise HTTPException(
            status_code=400,
            detail="Settings already exist for this user"
        )

    query = """
        INSERT INTO user_settings (user_id, theme, notifications)
        VALUES (%s, %s, %s)
    """

    values = (
        user_id,
        settings.theme,
        settings.notifications
    )

    cursor.execute(query, values)
    db.commit()

    setting_id = cursor.lastrowid

    cursor.close()
    db.close()

    return {
        "status": "success",
        "message": "Settings created successfully",
        "setting_id": setting_id,
        "user_id": user_id,
        "theme": settings.theme,
        "notifications": settings.notifications
    }

@app.get("/settings")
def get_settings(authorization: str = Header(...)):

    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor(dictionary=True)

    query = """
        SELECT setting_id, theme, notifications,
               created_at, updated_at
        FROM user_settings
        WHERE user_id = %s
    """

    cursor.execute(query, (user_id,))
    settings = cursor.fetchone()

    cursor.close()
    db.close()

    if not settings:
        raise HTTPException(
            status_code=404,
            detail="User settings not found"
        )

    return {
        "status": "success",
        "settings": settings
    }

@app.put("/settings")
def update_settings(
    settings: UserSettings,
    authorization: str = Header(...)
):
    try:
        token = authorization.split(" ")[1]

        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("user_id")

        if not user_id:
            raise HTTPException(
                status_code=401,
                detail="Invalid token"
            )

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token"
        )

    db = get_db()
    cursor = db.cursor()

    cursor.execute(
        "SELECT setting_id FROM user_settings WHERE user_id = %s",
        (user_id,)
    )

    existing = cursor.fetchone()

    if not existing:
        cursor.close()
        db.close()
        raise HTTPException(
            status_code=404,
            detail="Settings not found"
        )

    query = """
        UPDATE user_settings
        SET theme = %s, notifications = %s
        WHERE user_id = %s
    """

    values = (
        settings.theme,
        settings.notifications,
        user_id
    )

    cursor.execute(query, values)
    db.commit()

    cursor.close()
    db.close()

    return {
        "status": "success",
        "message": "Settings updated successfully",
        "theme": settings.theme,
        "notifications": settings.notifications
    }


@app.websocket("/ws/workout/{exercise_name}")
async def ai_workout(websocket: WebSocket, exercise_name: str):

    await websocket.accept()

    detector = None

    try:
        detector = PoseDetector()
        exercise_manager = ExerciseManager(exercise_name)

        await websocket.send_json({
            "status": "connected",
            "exercise": exercise_name
        })

        while True:

            frame_bytes = await websocket.receive_bytes()

            image_array = np.frombuffer(frame_bytes, dtype=np.uint8)
            frame = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

            if frame is None:
                continue

            # Detect pose and draw skeleton
            annotated_frame = detector.find_pose(frame)

            # Process exercise
            landmarks = detector.get_landmarks()
            results = exercise_manager.update(landmarks)

            # Encode annotated frame as JPEG
            success, buffer = cv2.imencode(".jpg", annotated_frame)

            if success:
                await websocket.send_bytes(buffer.tobytes())

            # Send exercise results
            await websocket.send_json(results)

    except WebSocketDisconnect:
        print(f"{exercise_name} workout disconnected")

    except Exception as e:
        print("AI Workout Error:", e)

        try:
            await websocket.close(code=1011)
        except Exception:
            pass

    finally:
        if detector:
            detector.close()

