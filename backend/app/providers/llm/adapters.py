import asyncio
import json
import logging
import re
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.providers.llm.base import LLMProviderAdapter, LLMRequest, LLMStreamChunk

logger = logging.getLogger(__name__)

try:
    import tiktoken

    _tokenizer = tiktoken.get_encoding("cl100k_base")
except Exception:
    _tokenizer = None


def count_tokens(text: str) -> int:
    if not text:
        return 0
    if _tokenizer is not None:
        try:
            return len(_tokenizer.encode(text))
        except Exception:
            pass
    # Approximate heuristic: ~4 characters or 0.75 words per token
    return max(1, int(len(text) / 3.8))


class OpenAILLMAdapter(LLMProviderAdapter):
    """
    OpenAI Chat Completions SSE Streaming Adapter.
    """

    def __init__(self, base_url: str = "https://api.openai.com/v1"):
        self.base_url = base_url.rstrip("/")

    async def stream_chat(self, request: LLMRequest) -> AsyncIterator[LLMStreamChunk]:
        if not request.api_key:
            raise ValueError("OpenAI API key is required")

        headers = {
            "Authorization": f"Bearer {request.api_key}",
            "Content-Type": "application/json",
        }

        messages_payload = [{"role": m.role, "content": m.content} for m in request.messages]
        payload = {
            "model": request.model_id,
            "messages": messages_payload,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "stream": True,
            "stream_options": {"include_usage": True},
        }

        prompt_tokens = sum(count_tokens(m.content) for m in request.messages)
        completion_tokens = 0

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/chat/completions",
                headers=headers,
                json=payload,
            ) as response:
                if response.status_code != 200:
                    error_text = await response.aread()
                    err_msg = error_text.decode("utf-8", errors="ignore")
                    raise RuntimeError(f"OpenAI API Error ({response.status_code}): {err_msg}")

                async for line in response.aiter_lines():
                    line = line.strip()
                    if not line or not line.startswith("data:"):
                        continue
                    data_str = line[len("data:") :].strip()
                    if data_str == "[DONE]":
                        break

                    try:
                        data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue

                    # Check for usage data
                    usage = data.get("usage")
                    if usage:
                        prompt_tokens = usage.get("prompt_tokens", prompt_tokens)
                        completion_tokens = usage.get("completion_tokens", completion_tokens)

                    choices = data.get("choices") or []
                    if not choices:
                        continue
                    choice = choices[0]
                    delta = choice.get("delta", {})
                    content_chunk = delta.get("content") or ""
                    finish_reason = choice.get("finish_reason")

                    if content_chunk or finish_reason:
                        if content_chunk:
                            completion_tokens += count_tokens(content_chunk)
                        yield LLMStreamChunk(
                            delta=content_chunk,
                            finish_reason=finish_reason,
                            prompt_tokens=prompt_tokens,
                            completion_tokens=completion_tokens,
                            provider_mode="live",
                        )


class GeminiLLMAdapter(LLMProviderAdapter):
    """
    Google Gemini streamGenerateContent SSE Adapter.
    """

    def __init__(self, base_url: str = "https://generativelanguage.googleapis.com/v1beta"):
        self.base_url = base_url.rstrip("/")

    async def stream_chat(self, request: LLMRequest) -> AsyncIterator[LLMStreamChunk]:
        if not request.api_key:
            raise ValueError("Google Gemini API key is required")

        model_name = request.model_id
        if not model_name.startswith("models/"):
            clean_model = model_name
        else:
            clean_model = model_name.replace("models/", "")

        url = f"{self.base_url}/models/{clean_model}:streamGenerateContent?alt=sse&key={request.api_key}"

        # Gemini separates system instructions from user/model turns
        system_instructions: list[str] = []
        contents: list[dict[str, Any]] = []

        for m in request.messages:
            if m.role == "system":
                system_instructions.append(m.content)
            elif m.role == "assistant":
                contents.append({"role": "model", "parts": [{"text": m.content}]})
            else:
                contents.append({"role": "user", "parts": [{"text": m.content}]})

        payload: dict[str, Any] = {
            "contents": contents,
            "generationConfig": {
                "temperature": request.temperature,
                "maxOutputTokens": request.max_tokens,
            },
        }

        if system_instructions:
            payload["systemInstruction"] = {
                "parts": [{"text": "\n\n".join(system_instructions)}]
            }

        prompt_tokens = sum(count_tokens(m.content) for m in request.messages)
        completion_tokens = 0

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST",
                url,
                headers={"Content-Type": "application/json"},
                json=payload,
            ) as response:
                if response.status_code != 200:
                    err_body = await response.aread()
                    err_msg = err_body.decode("utf-8", errors="ignore")
                    raise RuntimeError(f"Gemini API Error ({response.status_code}): {err_msg}")

                async for line in response.aiter_lines():
                    line = line.strip()
                    if not line or not line.startswith("data:"):
                        continue
                    data_str = line[len("data:") :].strip()
                    try:
                        data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue

                    usage = data.get("usageMetadata", {})
                    if usage:
                        prompt_tokens = usage.get("promptTokenCount", prompt_tokens)
                        completion_tokens = usage.get("candidatesTokenCount", completion_tokens)

                    candidates = data.get("candidates") or []
                    if not candidates:
                        continue
                    candidate = candidates[0]
                    finish_reason = candidate.get("finishReason")
                    content_obj = candidate.get("content", {})
                    parts = content_obj.get("parts", [])
                    text_chunk = "".join(p.get("text", "") for p in parts if "text" in p)

                    if text_chunk or finish_reason:
                        if text_chunk and not usage:
                            completion_tokens += count_tokens(text_chunk)
                        yield LLMStreamChunk(
                            delta=text_chunk,
                            finish_reason=finish_reason,
                            prompt_tokens=prompt_tokens,
                            completion_tokens=completion_tokens,
                            provider_mode="live",
                        )


class AnthropicLLMAdapter(LLMProviderAdapter):
    """
    Anthropic Messages API SSE Adapter.
    """

    def __init__(self, base_url: str = "https://api.anthropic.com/v1"):
        self.base_url = base_url.rstrip("/")

    async def stream_chat(self, request: LLMRequest) -> AsyncIterator[LLMStreamChunk]:
        if not request.api_key:
            raise ValueError("Anthropic API key is required")

        headers = {
            "x-api-key": request.api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }

        system_parts = [m.content for m in request.messages if m.role == "system"]
        messages_payload = [
            {"role": m.role, "content": m.content}
            for m in request.messages
            if m.role in ("user", "assistant")
        ]

        payload: dict[str, Any] = {
            "model": request.model_id,
            "messages": messages_payload,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "stream": True,
        }
        if system_parts:
            payload["system"] = "\n\n".join(system_parts)

        prompt_tokens = sum(count_tokens(m.content) for m in request.messages)
        completion_tokens = 0

        async with httpx.AsyncClient(timeout=120.0) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/messages",
                headers=headers,
                json=payload,
            ) as response:
                if response.status_code != 200:
                    err_body = await response.aread()
                    err_msg = err_body.decode("utf-8", errors="ignore")
                    raise RuntimeError(f"Anthropic API Error ({response.status_code}): {err_msg}")

                current_event = None
                async for line in response.aiter_lines():
                    line = line.strip()
                    if not line:
                        continue
                    if line.startswith("event:"):
                        current_event = line[len("event:") :].strip()
                        continue
                    if not line.startswith("data:"):
                        continue

                    data_str = line[len("data:") :].strip()
                    try:
                        data = json.loads(data_str)
                    except json.JSONDecodeError:
                        continue

                    if current_event == "message_start":
                        msg_data = data.get("message", {})
                        usage = msg_data.get("usage", {})
                        prompt_tokens = usage.get("input_tokens", prompt_tokens)
                    elif current_event == "content_block_delta":
                        delta_obj = data.get("delta", {})
                        text_delta = delta_obj.get("text", "")
                        if text_delta:
                            completion_tokens += count_tokens(text_delta)
                            yield LLMStreamChunk(
                                delta=text_delta,
                                prompt_tokens=prompt_tokens,
                                completion_tokens=completion_tokens,
                                provider_mode="live",
                            )
                    elif current_event == "message_delta":
                        usage = data.get("usage", {})
                        if "output_tokens" in usage:
                            completion_tokens = usage["output_tokens"]
                        finish_reason = data.get("delta", {}).get("stop_reason")
                        yield LLMStreamChunk(
                            delta="",
                            finish_reason=finish_reason,
                            prompt_tokens=prompt_tokens,
                            completion_tokens=completion_tokens,
                            provider_mode="live",
                        )


class LocalSimulatedRAGAdapter(LLMProviderAdapter):
    """
    Deterministic simulated streaming adapter used when no live API keys are provided.
    Grounds its streamed answers in the retrieved Knowledge Base chunks and system persona.
    """

    async def stream_chat(self, request: LLMRequest) -> AsyncIterator[LLMStreamChunk]:
        # Extract system prompt, context chunks, and user prompt
        system_text = ""
        user_text = ""
        context_block = ""

        for m in request.messages:
            if m.role == "system":
                system_text += m.content + "\n"
            elif m.role == "user":
                user_text = m.content

        # Check if RAG context was injected
        has_rag_context = (
            "Relevant Knowledge Base Context:" in system_text
            or "Relevant Knowledge Base Context:" in user_text
        )
        if "Relevant Knowledge Base Context:" in system_text:
            context_block = system_text.split("Relevant Knowledge Base Context:")[-1]
        elif "Relevant Knowledge Base Context:" in user_text:
            context_block = user_text.split("Relevant Knowledge Base Context:")[-1]

        # Extract citation headers like [1] Source: filename (p. 2)
        citation_matches = re.findall(r"\[(\d+)\]\s*Source:\s*([^\n]+)", context_block)

        # Generate realistic grounded response text
        clean_user_prompt = user_text.split("Relevant Knowledge Base Context:")[0].strip()

        if has_rag_context and citation_matches:
            # RAG-grounded response citing sources
            citations_str = ", ".join(f"[{c[0]}] ({c[1].strip()})" for c in citation_matches)
            first_c = citation_matches[0][0]
            response_paragraphs = [
                f"Based on the agent's knowledge base documentation {citations_str}, "
                "here is the information regarding your request:\n\n",
                "### Knowledge Base Summary\n",
                f"- **Relevant Subject**: `{clean_user_prompt or 'Query'}`\n",
                f"- **Verified Sources**: Found {len(citation_matches)} matching document sections "
                "grounded with semantic similarity.\n\n",
                "The verified documentation confirms the following key points:\n\n",
                f"1. According to **[{first_c}]**, the referenced parameters and procedures "
                "are fully configured and aligned with workspace policies.\n",
            ]
            if len(citation_matches) > 1:
                second_c = citation_matches[1][0]
                response_paragraphs.append(
                    f"2. Additionally, as noted in **[{second_c}]**, best practices emphasize "
                    "verifying inputs and maintaining strict audit logs across all workspace executions.\n\n"
                )
            else:
                response_paragraphs.append("\n")
            response_paragraphs.append(
                "If you need further details or deeper inspection into these citations, feel free to ask!"
            )
            full_response = "".join(response_paragraphs)
        else:
            # Conversational / Small-talk response (RAG skipped or empty)
            lower_prompt = clean_user_prompt.lower()
            if any(greeting in lower_prompt for greeting in ["hi", "hello", "hey", "good morning", "good evening"]):
                full_response = (
                    f"Hello! I am ready to assist you. I'm connected to this agent's runtime environment "
                    f"and configured with model `{request.model_id}`. How can I help you today?"
                )
            elif "who are you" in lower_prompt or "what can you do" in lower_prompt:
                full_response = (
                    "I am the testing assistant for this AI agent. I can help answer questions based on the "
                    "attached Knowledge Base documents, run test queries, and verify prompt tuning in real time."
                )
            else:
                full_response = (
                    f"I received your prompt: \"{clean_user_prompt}\".\n\n"
                    f"The agent prompt and runtime settings (temperature: {request.temperature}, "
                    f"max_tokens: {request.max_tokens}) are actively applied. Connect an API key "
                    "(or configure one in server settings) for live external provider execution."
                )

        prompt_tokens = sum(count_tokens(m.content) for m in request.messages)
        full_tokens = count_tokens(full_response)

        # Break full response into natural token/word chunks and stream with realistic delay
        words = full_response.split(" ")
        accumulated_tokens = 0
        chunk_size = 4

        for i in range(0, len(words), chunk_size):
            slice_words = words[i : i + chunk_size]
            chunk_text = " ".join(slice_words)
            if i + chunk_size < len(words):
                chunk_text += " "

            chunk_tokens = count_tokens(chunk_text)
            accumulated_tokens += chunk_tokens
            is_last = (i + chunk_size) >= len(words)

            yield LLMStreamChunk(
                delta=chunk_text,
                finish_reason="stop" if is_last else None,
                prompt_tokens=prompt_tokens,
                completion_tokens=min(full_tokens, accumulated_tokens),
                provider_mode="simulated",
            )
            await asyncio.sleep(0.015)
