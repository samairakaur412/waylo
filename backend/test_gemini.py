
import os
import time

from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

start = time.perf_counter()

print("Sending request to Gemini...", flush=True)

try:
    with genai.Client(
        api_key=os.environ["GEMINI_API_KEY"],
        http_options=types.HttpOptions(
            timeout=20000,
            retry_options=types.HttpRetryOptions(
                attempts=1
            )
        )
    ) as client:

        response = client.models.generate_content(
            model="gemini-3.1-flash-lite",
            contents="Reply with exactly: Hello Waylo",
            config=types.GenerateContentConfig(
                max_output_tokens=100
            )
        )

        print("Response:", response.text)

except Exception as error:
    print("Error type:", type(error).__name__)
    print("Error status:", getattr(error, "code", "unknown"))

finally:
    print(
        "Elapsed seconds:",
        round(time.perf_counter() - start, 2)
    )
