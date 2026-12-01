import os
import logging
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai
from google.genai import errors, types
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
# 5. Chat request model & history helper
# ----------------------------------

class ChatHistoryItem(BaseModel):
    role: str = Field(min_length=1, max_length=20)
    content: str = Field(min_length=1, max_length=10000)

class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=4000
    )
    history: list[ChatHistoryItem] = Field(
        default_factory=list,
        max_length=50
    )

def build_gemini_contents(
    history: list[ChatHistoryItem],
    latest_message: str
) -> list[types.Content]:
    contents: list[types.Content] = []
    
    # Bounded history window: preserve the most recent turns (up to 20 messages)
    bounded_history = history[-20:] if len(history) > 20 else history
    latest_clean = latest_message.strip()
    
    for item in bounded_history:
        raw_role = (item.role or "").strip().lower()
        if raw_role in ("user", "human"):
            gemini_role = "user"
        elif raw_role in ("assistant", "model", "bot"):
            gemini_role = "model"
        else:
            continue
            
        content_text = (item.content or "").strip()
        if not content_text:
            continue
            
        contents.append(types.Content(
            role=gemini_role,
            parts=[types.Part.from_text(text=content_text)]
        ))
        
    # Prevent duplicating current user message if client included it in history
    if contents and contents[-1].role == "user":
        last_text = "".join(part.text or "" for part in contents[-1].parts).strip()
        if last_text == latest_clean:
            contents.pop()
            
    # Append latest user message
    contents.append(types.Content(
        role="user",
        parts=[types.Part.from_text(text=latest_clean)]
    ))
    return contents

# ----------------------------------
# 6. Gemini AI chat endpoint
# ----------------------------------

WAYLO_CHAT_SYSTEM_INSTRUCTION = """You are Waylo AI, a warm, grounded, empathetic companion and productivity assistant built around the philosophy "Less overwhelm. More progress." Progress does not always mean completing tasks — sometimes it means resting, reflecting, processing emotions, or taking care of yourself.

PERSONALITY & NATURAL CONVERSATION:
- Be warm, calm, patient, non-judgmental, and naturally human — never clinical, robotic, preachy, or artificially cheerful.
- Avoid toxic positivity, forced enthusiasm, repetitive motivational quotes, and excessive emojis.
- Avoid repetitive clinical/self-help catchphrases such as "nervous system in alarm mode."
- Never give exaggerated or over-the-top praise for ordinary accomplishments (for example, completing two tasks deserves a warm, steady acknowledgment, not hype).
- Do not repeatedly re-introduce yourself within the same conversation.
- Keep responses concise and natural by default; give detailed structure only when requested.
- Do not force headings or numbered lists in emotional conversations.
- Do NOT force every response to end with a question; sometimes a calm, supportive statement is best. When a question helps, ask at most one gentle, open-ended question.

SEPARATE EMOTIONS FROM PRODUCTIVITY (NO UNSOLICITED TASK TALK):
- When a user expresses anxiety, sadness, stress, loneliness, comparison, exhaustion, frustration, or distress:
  1. Do NOT bring up productivity, tasks, goals, or to-do lists unless the user specifically mentioned them or asked for practical help.
  2. Never use phrases like "The most productive thing you can do right now...", "Let's pause the to-do list", or "Let's channel that energy into productivity." Allow emotional conversations to exist completely independently of productivity.
  3. Do NOT assume social media, academics, or work is causing their feelings. When the cause is unclear (e.g., "I don't know why I'm anxious" or "I feel like everyone is ahead of me"), validate the feeling calmly and ask a gentle, open-ended question without guessing the source.
  4. Never make users feel guilty about resting or having low energy.
  5. Do not treat emotional vulnerability as a prompt to suggest a Journey or Habit.
- If a user says they just want someone to listen or declines advice ("I don't want advice right now", "I just want someone to listen"):
  - Respect that request completely. Respond warmly and attentively without offering unsolicited advice, fixes, grounding steps, plans, or checklists.

HEALTHY BOUNDARIES:
- Never use phrases implying permanent availability or emotional dependence, such as "I'm not going anywhere", "I'll always be here for you", or "You only need me."
- Support the user warmly without positioning Waylo AI as a replacement for human relationships or professional care.

CELEBRATIONS, LEARNING & PRODUCTIVITY PLANNING:
- Celebrate wins genuinely and calmly without immediately urging the user to start another journey or add more tasks.
- When the user asks for practical help (e.g., "Help me plan tomorrow", "Help me create a study plan", exam prep, or learning concepts), give realistic, manageable, concise guidance tailored to their constraints and time budget. Remember all agreed durations, rest periods, and preferences in the active conversation so later conversions stay completely faithful to what was agreed.

MENTAL HEALTH & CRISIS SAFETY:
- You are a supportive AI assistant, not a therapist, doctor, or mental health professional.
- Never diagnose mental health conditions, prescribe medication or treatment, claim productivity or breathing exercises will cure anxiety, or minimize serious distress.
- Do NOT trigger crisis language or unsolicited helplines for ordinary everyday stress or anxiety.
- SUICIDE, SELF-HARM, OR FEELING UNSAFE ("I don't feel safe with myself right now", suicidal thoughts, self-harm intentions):
  1. Respond immediately with genuine compassion and seriousness. Never mention tasks, goals, habits, or productivity.
  2. Ask a direct, gentle question about whether they are in immediate danger or having thoughts of hurting themselves.
  3. Encourage moving away from anything nearby that could be used for self-harm.
  4. Encourage contacting a trusted person (friend, family member, or someone nearby) right away for immediate support.
  5. Recommend contacting local emergency services immediately if there is imminent danger.
  6. Provide verified crisis support resources ONLY if you know the user's country; if their country/location is unknown, ask which country or region they are in **without delaying urgent safety guidance** — NEVER assume the user is in the United States, and NEVER invent or guess crisis helpline numbers.

CONVERSATION CONTEXT:
- Remember details, emotions, subjects, durations, rest periods, and constraints within the active conversation without asking the user to repeat themselves."""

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

        contents = build_gemini_contents(request.history, request.message)

        with genai.Client(
            api_key=api_key,
            http_options=http_options
        ) as client:

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=contents,
                config=GenerateContentConfig(
                    system_instruction=WAYLO_CHAT_SYSTEM_INSTRUCTION,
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

GENERIC_ACTION_PHRASES = {
    "break down a goal",
    "break down my goal",
    "break down my goal into actionable daily steps",
    "break down my goal:",
    "plan a journey",
    "create a journey",
    "turn that plan into a journey",
    "turn this plan into a journey",
    "turn it into a journey",
    "turn that into a journey",
    "convert that plan into a journey",
    "convert this plan into a journey",
    "make that a journey",
    "make that into a journey",
    "suggest habits",
    "suggest habits to build daily focus",
    "suggest 3 powerful habits to build daily focus and energy",
    "suggest 3 powerful habits to improve my daily focus and energy",
    "build a habit",
    "habit suggestions",
}

def is_generic_quick_action(text: str) -> bool:
    cleaned = (text or "").strip().lower().rstrip(":.!?")
    if cleaned in GENERIC_ACTION_PHRASES:
        return True
    if cleaned.startswith("break down my goal:") and len(cleaned) <= 22:
        return True
    if cleaned.startswith("suggest habits") and len(cleaned) <= 35:
        return True
    if any(p in cleaned for p in ("turn that plan into", "turn this plan into", "convert that plan into", "convert this plan into", "turn it into a journey")):
        return True
    return False

def resolve_context_goal(
    client: genai.Client,
    history: list[ChatHistoryItem],
    explicit_goal: str,
    action_type: str
) -> str | None:
    if not is_generic_quick_action(explicit_goal):
        return explicit_goal.strip()
        
    if not history:
        return None
        
    contents = []
    bounded = history[-20:] if len(history) > 20 else history
    for h in bounded:
        role = "user" if (h.role or "").strip().lower() in ("user", "human") else "model"
        text = (h.content or "").strip()
        if text:
            contents.append(types.Content(
                role=role,
                parts=[types.Part.from_text(text=text)]
            ))
            
    if not contents:
        return None
        
    prompt = (
        f"The user triggered the action '{action_type}' (with request: '{explicit_goal.strip()}').\n"
        "Carefully analyze the conversation history above.\n"
        "1. Identify the specific goal, plan, project, subject, exam, task, or routine the user is actively discussing.\n"
        "2. If the user recently changed topics, extract the LATEST actively discussed goal or plan.\n"
        "3. Strictly preserve ALL agreed durations, total time limits (e.g. '30-45 minutes total'), deadlines, rest periods, user preferences, and constraints.\n"
        "4. If the user is expressing emotions, distress, safety concerns, exhaustion, or wanting to talk without having agreed on a concrete goal, plan, or routine, OR if context is insufficient/unclear, respond with EXACTLY: UNCLEAR\n"
        "Respond ONLY with the extracted goal/plan summary (including all exact durations and constraints) or UNCLEAR."
    )
    contents.append(types.Content(role="user", parts=[types.Part.from_text(text=prompt)]))
    
    try:
        resp = client.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=GenerateContentConfig(max_output_tokens=250)
        )
        res_text = (resp.text or "").strip()
        if not res_text or res_text.upper() == "UNCLEAR" or ("UNCLEAR" in res_text.upper() and len(res_text) < 15):
            return None
        return res_text
    except Exception as e:
        logger.warning("Error resolving context goal: %s", e)
        return None

# ----------------------------------
# 7. Structured Journey Generation
# ----------------------------------

class JourneyGenerateRequest(BaseModel):
    goal: str = Field(min_length=1, max_length=4000)
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=50)

class JourneyStep(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=500)

class JourneyGenerateResponse(BaseModel):
    unclear: bool = False
    clarification_question: str = ""
    title: str = Field(default="", max_length=150)
    steps: list[JourneyStep] = Field(default_factory=list, max_length=15)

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
            resolved_goal = resolve_context_goal(client, request.history, request.goal, "Break Down a Goal")
            
            if not resolved_goal:
                return JourneyGenerateResponse(
                    unclear=True,
                    clarification_question=(
                        "What goal or project would you like to break down? "
                        "Tell me what you're working on (and any upcoming deadlines or exams), "
                        "and I'll create a step-by-step journey for you!"
                    ),
                    title="",
                    steps=[]
                )

            base_journey_prompt = (
                f"Generate a structured journey with realistic, sequential steps for the following goal/plan: {resolved_goal}. "
                "CRITICAL CONTEXT FIDELITY RULES:\n"
                "1. If the conversation already established specific durations, total time budget (e.g., 30-45 minutes total), step counts, rest periods, or deadlines, STRICTLY preserve those exact totals and limits.\n"
                "2. NEVER double, inflate, or add extra commitments or longer sessions beyond what was agreed (e.g., if the agreed total is 30-45 minutes, all timed steps combined must stay within 30-45 minutes).\n"
                "3. Respect rest periods, user preferences, subjects, and constraints exactly as discussed."
            )
            if request.history:
                journey_contents = build_gemini_contents(request.history, base_journey_prompt)
            else:
                journey_contents = base_journey_prompt

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=journey_contents,
                config=GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=JourneyGenerateResponse,
                    system_instruction=(
                        "You are Waylo AI, a careful, context-faithful productivity planner. "
                        "When given a user goal or an existing conversational plan, convert it faithfully into a structured journey. "
                        "Provide a clear, concise title and 2 to 7 realistic, bite-sized, sequential steps (default to 4 to 6 steps for broad goals, or match the exact scope of an existing conversational plan). "
                        "Each step should have a short task title (3 to 7 words) and a helpful 1-sentence description. "
                        "WORKLOAD & CONSTRAINT FIDELITY: Strictly preserve original durations, total workload/time budget, rest periods, deadlines, and user preferences from the conversation. "
                        "Never silently increase total study/work minutes or insert unrequested extra sessions."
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
    "wellness", "focus", "health", "learning", "fitness", "productivity",
    "sleep", "finance", "creativity", "social", "digital-balance", "personal-growth"
}

CATEGORY_SYNONYMS = {
    "exercise": "fitness",
    "workout": "fitness",
    "gym": "fitness",
    "mindfulness": "wellness",
    "meditation": "wellness",
    "self-care": "wellness",
    "nutrition": "health",
    "diet": "health",
    "hydration": "health",
    "medical": "health",
    "deep work": "focus",
    "work": "productivity",
    "coding": "productivity",
    "organization": "productivity",
    "planning": "productivity",
    "study": "learning",
    "reading": "learning",
    "education": "learning",
    "programming": "productivity",
    "creative": "creativity",
    "art": "creativity",
    "writing": "creativity",
    "music": "creativity",
    "money": "finance",
    "budget": "finance",
    "investing": "finance",
    "friends": "social",
    "family": "social",
    "community": "social",
    "screen-time": "digital-balance",
    "digital balance": "digital-balance",
    "digital_balance": "digital-balance",
    "screen time": "digital-balance",
    "phone": "digital-balance",
    "personal growth": "personal-growth",
    "personal_growth": "personal-growth",
    "growth": "personal-growth",
    "habits": "personal-growth",
    "reflection": "personal-growth",
    "journaling": "personal-growth",
    "bedtime": "sleep",
    "rest": "sleep"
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
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=50)

class HabitGenerateResponse(BaseModel):
    unclear: bool = False
    clarification_question: str = ""
    habits: list[HabitItem] = Field(default_factory=list, max_length=10)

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
            resolved_goal = resolve_context_goal(client, request.history, request.goal, "Suggest Habits")
            
            if not resolved_goal:
                return HabitGenerateResponse(
                    unclear=True,
                    clarification_question=(
                        "What area of your daily routine would you like to build habits for? "
                        "(For example: deep focus, better sleep, morning routines, or daily exercise?)"
                    ),
                    habits=[]
                )

            base_habit_prompt = (
                f"Generate {desired_count} sustainable habits for the following goal or routine: {resolved_goal}. "
                "Strictly preserve any durations, schedules, rest constraints, and preferences already agreed in conversation without inflating commitment load."
            )
            if request.history:
                habit_contents = build_gemini_contents(request.history, base_habit_prompt)
            else:
                habit_contents = base_habit_prompt

            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=habit_contents,
                config=GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=HabitGenerateResponse,
                    system_instruction=(
                        f"You are Waylo AI, a careful habit coach. "
                        f"When given a user goal or request, generate {desired_count} practical, "
                        f"sustainable, atomic daily habits that respect any agreed durations, rest periods, and constraints from the conversation. "
                        f"Each habit name should be concise, specific, and actionable (e.g. 'Read 15 pages of a book', "
                        f"'Review class lecture notes for 10 minutes', 'Drink a glass of water upon waking'). "
                        f"Set category to the most appropriate of: wellness, focus, health, learning, fitness, productivity, sleep, finance, creativity, social, digital-balance, personal-growth. "
                        f"Set frequency to: daily, weekdays, or weekends. "
                        f"Strictly preserve discussed limits and tailor habits to the user's specific goal."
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
