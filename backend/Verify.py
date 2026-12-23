from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from passlib.context import CryptContext
import mysql.connector
import jwt

# --- Configuration ---
SECRET_KEY = "1234566890"
ALGORITHM = "HS256"
DB_CONFIG = {
    "host": "localhost",
    "user": "root",
    "password": "zxcvbnm$15092003",
    "database": "fitrium_db"
}


app = FastAPI()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# --- CORS Setup ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Replace "*" with your frontend URL in production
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

class UserProfileUpdate(BaseModel):
    username: str
    email: str
    age: int | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    fitness_goal: str | None = None


# --- Database & Auth Helpers ---
def get_db():
    return mysql.connector.connect(**DB_CONFIG)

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
        raise HTTPException(status_code=401, detail="Missing or invalid token")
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
        raise HTTPException(status_code=400, detail="Email or username already exists")
    finally:
        cursor.close()
        db.close()

@app.post("/login")
def login(user: UserLogin):
    db = get_db()
    cursor = db.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users WHERE email = %s", (user.email,))
    db_user = cursor.fetchone()
    cursor.close()
    db.close()

    if not db_user or not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({
        "sub": db_user["email"],
        "user_id": db_user["id"],
        "username": db_user["username"],
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "username": db_user["username"],
        "email": db_user["email"],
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
