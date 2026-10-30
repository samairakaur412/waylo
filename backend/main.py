import os
import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai
from google.genai import errors
from google.genai.types import HttpOptions, HttpRetryOptions, GenerateContentConfig

# ----------------------------------
# 1. Load environment variables
# ----------------------------------

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

MODEL_NAME = "gemini-3.1-flash-lite"

logger = logging.getLogger(__name__)

# ----------------------------------
# 2. Create FastAPI application
# ----------------------------------

app = FastAPI(
    title="Waylo API",
    description="Backend API for Waylo AI Productivity App",
    version="1.0.0"
)

# ----------------------------------
# 3. Home endpoint
# ----------------------------------

@app.get("/")
def home():
    return {
        "message": "Waylo backend is running!",
        "version": "1.0.0"
    }

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080"],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
# ----------------------------------
# 4. Health check endpoint
# ----------------------------------

@app.get("/health")
def health():
    return {"status": "ok"}

# ----------------------------------
# 5. Chat request model
# ----------------------------------

class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=4000
    )

# ----------------------------------
# 6. Gemini AI chat endpoint
# ----------------------------------

@app.post("/api/chat")
def chat(request: ChatRequest):

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Waylo AI is not configured."
        )

    try:
        # Create Gemini client with timeout
        # and limited retry attempts.

        http_options = HttpOptions(
            timeout=30000,
            retry_options=HttpRetryOptions(
                attempts=2
            )
        )

        with genai.Client(
            api_key=api_key,
            http_options=http_options
        ) as client:

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=request.message,
                config=GenerateContentConfig(
                    system_instruction=(
                        "You are Waylo AI, a friendly, "
                        "practical productivity assistant. "
                        "Help users break overwhelming goals "
                        "into small, realistic, actionable steps. "
                        "Suggest sustainable daily habits and "
                        "encourage progress without judgment. "
                        "Keep answers clear, concise and organized."
                    ),
                    max_output_tokens=1024
                )
            )

        # Check whether Gemini returned text
        reply = response.text

        if not reply:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        return {"reply": reply}

    # Handle Gemini API failures
    except errors.APIError as exc:

        logger.warning(
            "Gemini API error: %s",
            getattr(exc, "code", "unknown")
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "Waylo AI is temporarily unavailable. "
                "Please try again."
            )
        ) from exc

    except HTTPException:
        raise

    # Handle unexpected errors
    except Exception:

        logger.exception("Unexpected Waylo AI error")

        raise HTTPException(
            status_code=500,
            detail="An unexpected server error occurred."
        )

# ----------------------------------
# 7. Structured Journey Generation
# ----------------------------------

class JourneyGenerateRequest(BaseModel):
    goal: str = Field(min_length=1, max_length=4000)

class JourneyStep(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=500)

class JourneyGenerateResponse(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    steps: list[JourneyStep] = Field(min_length=1, max_length=15)

@app.post("/api/journeys/generate", response_model=JourneyGenerateResponse)
def generate_journey(request: JourneyGenerateRequest):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Waylo AI is not configured."
        )

    try:
        http_options = HttpOptions(
            timeout=30000,
            retry_options=HttpRetryOptions(attempts=2)
        )

        with genai.Client(
            api_key=api_key,
            http_options=http_options
        ) as client:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=request.goal,
                config=GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=JourneyGenerateResponse,
                    system_instruction=(
                        "You are Waylo AI, an expert productivity planner. "
                        "When given a user goal, break it down into a structured journey. "
                        "Provide a compelling, concise title for the journey and 4 to 7 realistic, "
                        "bite-sized, actionable steps ordered sequentially. "
                        "Each step should have a short task title (3 to 7 words) "
                        "and a helpful, encouraging 1-sentence description."
                    ),
                    max_output_tokens=1024
                )
            )

        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        data = JourneyGenerateResponse.model_validate_json(response.text)
        return data

    except errors.APIError as exc:
        logger.warning(
            "Gemini API error during journey generation: %s",
            getattr(exc, "code", "unknown")
        )
        raise HTTPException(
            status_code=503,
            detail="Waylo AI is temporarily unavailable. Please try again."
        ) from exc

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception("Unexpected error generating journey: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Failed to generate structured journey. Please try again."
        ) from exc



# ----------------------------------
# 8. Structured Habit Generation
# ----------------------------------

SUPPORTED_HABIT_CATEGORIES = {
    "wellness", "focus", "health", "learning", "study", "work", "coding",
    "fitness", "reading", "planning", "self-care", "personal", "finance",
    "creative", "social", "household", "other"
}

CATEGORY_SYNONYMS = {
    "exercise": "fitness",
    "workout": "fitness",
    "gym": "fitness",
    "mindfulness": "wellness",
    "meditation": "wellness",
    "sleep": "health",
    "nutrition": "health",
    "diet": "health",
    "hydration": "health",
    "productivity": "focus",
    "deep work": "focus",
    "organization": "planning",
    "education": "learning",
    "programming": "coding"
}

def normalize_habit_category(cat: str) -> str:
    cleaned = (cat or "").strip().lower()
    if cleaned in SUPPORTED_HABIT_CATEGORIES:
        return cleaned
    if cleaned in CATEGORY_SYNONYMS:
        return CATEGORY_SYNONYMS[cleaned]
    return "wellness"

def normalize_habit_frequency(freq: str) -> str:
    cleaned = (freq or "").strip().lower()
    if any(k in cleaned for k in ["weekday", "workday", "mon-fri", "mon"]):
        return "weekdays"
    if any(k in cleaned for k in ["weekend", "sat", "sun"]):
        return "weekends"
    return "daily"

class HabitItem(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(default="wellness", max_length=50)
    frequency: str = Field(default="daily", max_length=50)

class HabitGenerateRequest(BaseModel):
    goal: str = Field(min_length=1, max_length=4000)
    count: int = Field(default=3, ge=1, le=10)

class HabitGenerateResponse(BaseModel):
    habits: list[HabitItem] = Field(min_length=1, max_length=10)

@app.post("/api/habits/generate", response_model=HabitGenerateResponse)
def generate_habits(request: HabitGenerateRequest):
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Waylo AI is not configured."
        )

    try:
        http_options = HttpOptions(
            timeout=30000,
            retry_options=HttpRetryOptions(attempts=2)
        )

        with genai.Client(
            api_key=api_key,
            http_options=http_options
        ) as client:
            desired_count = request.count if request.count and 1 <= request.count <= 10 else 3
            prompt_content = f"Generate {desired_count} sustainable habits for the following goal or routine: {request.goal}"

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=prompt_content,
                config=GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=HabitGenerateResponse,
                    system_instruction=(
                        f"You are Waylo AI, an expert habit coach. "
                        f"When given a user goal or request, generate {desired_count} practical, "
                        f"sustainable, atomic daily habits that can easily be integrated into a daily routine. "
                        f"Each habit name should be concise, specific, and actionable (e.g. 'Read 15 pages of a book', "
                        f"'Review class lecture notes for 10 minutes', 'Drink a glass of water upon waking'). "
                        f"Set category to the most appropriate of: wellness, focus, health, learning, study, work, coding, fitness, reading, planning, self-care. "
                        f"Set frequency to: daily, weekdays, or weekends."
                    ),
                    max_output_tokens=1024
                )
            )

        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response."
            )

        data = HabitGenerateResponse.model_validate_json(response.text)
        
        # Normalize categories and frequencies to supported Waylo values
        normalized_habits = []
        for h in data.habits:
            normalized_habits.append(HabitItem(
                name=h.name.strip(),
                category=normalize_habit_category(h.category),
                frequency=normalize_habit_frequency(h.frequency)
            ))
            
        return HabitGenerateResponse(habits=normalized_habits)

    except errors.APIError as exc:
        logger.warning(
            "Gemini API error during habit generation: %s",
            getattr(exc, "code", "unknown")
        )
        raise HTTPException(
            status_code=503,
            detail="Waylo AI is temporarily unavailable. Please try again."
        ) from exc

    except HTTPException:
        raise

    except Exception as exc:
        logger.exception("Unexpected error generating habits: %s", exc)
        raise HTTPException(
            status_code=500,
            detail="Failed to generate structured habits. Please try again."
        ) from exc
