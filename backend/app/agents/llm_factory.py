"""
LLM Factory: Multi-provider support (OpenAI GPT-4o, Google Gemini) with structured reasoning and resilient fallbacks.
"""
import json
import logging
from typing import Dict, Any, Optional
from app.config import settings

logger = logging.getLogger("agent.llm")

class LLMService:
    def __init__(self):
        self.openai_client = None
        self.gemini_client = None
        self._init_clients()

    def _init_clients(self):
        # 1. Initialize OpenAI client if key is configured
        if settings.OPENAI_API_KEY:
            try:
                from openai import OpenAI
                self.openai_client = OpenAI(api_key=settings.OPENAI_API_KEY)
                logger.info("OpenAI client initialized successfully.")
            except Exception as e:
                logger.warning(f"Failed to initialize OpenAI client: {e}")

        # 2. Initialize Google Gemini client if key is configured
        if settings.GEMINI_API_KEY:
            try:
                from google import genai
                self.gemini_client = genai.Client(api_key=settings.GEMINI_API_KEY)
                logger.info("Google Gemini client initialized successfully.")
            except Exception as e:
                logger.warning(f"Failed to initialize Google Gemini client: {e}")

    def generate_json_response(self, system_prompt: str, user_prompt: str, default_fallback: Dict[str, Any]) -> Dict[str, Any]:
        """Calls LLM with strict JSON instruction, falling back gracefully if network/quota fails."""
        
        # Try OpenAI if available
        if self.openai_client and settings.OPENAI_API_KEY:
            try:
                completion = self.openai_client.chat.completions.create(
                    model=settings.OPENAI_MODEL,
                    messages=[
                        {"role": "system", "content": system_prompt + "\n\nCRITICAL: Respond ONLY with a valid, unescaped JSON object matching the requested schema without markdown codeblocks or extra commentary."},
                        {"role": "user", "content": user_prompt}
                    ],
                    response_format={"type": "json_object"},
                    temperature=0.2
                )
                raw_text = completion.choices[0].message.content.strip()
                return json.loads(raw_text)
            except Exception as e:
                logger.warning(f"OpenAI completion call failed: {e}")

        # Try Google Gemini if available
        if self.gemini_client and settings.GEMINI_API_KEY:
            try:
                from google import genai
                response = self.gemini_client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=f"System Instruction:\n{system_prompt}\n\nUser Request:\n{user_prompt}",
                    config=genai.types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.2
                    )
                )
                if response.text:
                    return json.loads(response.text.strip())
            except Exception as e:
                logger.warning(f"Gemini generation call failed: {e}")

        # Domain-aware deterministic fallback
        return default_fallback

llm_service = LLMService()
