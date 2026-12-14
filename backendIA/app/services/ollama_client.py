import asyncio
import json
import requests
import time
from typing import Any, AsyncIterator, Dict
from app.models.schemas import PromptRequest, PromptResponse
from app.core.config import settings
from datetime import datetime


class OllamaClient:
    def __init__(self, base_url: str = None, model: str = None):
        self.base_url = base_url or settings.ollama_base_url
        self.model = model or settings.ollama_model
    
    def generate_response(self, prompt_request: PromptRequest) -> PromptResponse:
        """Générer une réponse via Ollama"""
        start_time = time.time()
        
        payload = self._build_ollama_payload(prompt_request, stream=prompt_request.stream)

        try:
            # Faire l'appel à l'API Ollama
            # Timeout de 5 minutes (300 secondes) pour les analyses longues
            # Le test direct montre ~173 secondes, on prévoit une marge
            # Utiliser stream=True pour permettre la collecte progressive des données
            response = requests.post(
                f"{self.base_url}/api/generate",
                json=payload,
                stream=True,
                timeout=(15, None),
            )
            response.raise_for_status()
            
            # Traiter la réponse
            # Avec stream=True dans requests, on peut toujours utiliser iter_lines()
            # Ollama retourne soit une ligne JSON (stream=False) soit plusieurs lignes (stream=True)
            full_response = ""
            for line in response.iter_lines():
                if line:
                    try:
                        data = line.decode('utf-8')
                        if data.strip():
                            chunk = json.loads(data)
                            full_response += self._chunk_text(chunk)
                            if chunk.get('done', False):
                                break
                    except json.JSONDecodeError:
                        continue
            
            response_text = full_response
            
            processing_time = time.time() - start_time
            
            return PromptResponse(
                response=response_text,
                model=prompt_request.model or self.model,
                created_at=datetime.utcnow(),
                processing_time=processing_time
            )
            
        except requests.exceptions.RequestException as e:
            raise Exception(f"Erreur lors de l'appel à Ollama: {str(e)}")
        except Exception as e:
            raise Exception(f"Erreur lors du traitement de la réponse: {str(e)}")

    @staticmethod
    def _chunk_text(chunk: Dict[str, Any]) -> str:
        if not isinstance(chunk, dict):
            return ""
        piece = chunk.get("response")
        if piece:
            return str(piece)
        message = chunk.get("message")
        if isinstance(message, dict) and message.get("content"):
            return str(message.get("content") or "")
        thinking = chunk.get("thinking")
        if thinking:
            return str(thinking)
        return ""

    def _build_ollama_payload(self, prompt_request: PromptRequest, stream: bool) -> Dict[str, Any]:
        payload: Dict[str, Any] = {
            "model": prompt_request.model or self.model,
            "prompt": prompt_request.prompt,
            "stream": stream,
            "think": True if prompt_request.think is None else bool(prompt_request.think),
        }
        if prompt_request.temperature is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["temperature"] = prompt_request.temperature
        if prompt_request.max_tokens is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["num_predict"] = prompt_request.max_tokens
        if prompt_request.top_p is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["top_p"] = prompt_request.top_p
        if prompt_request.top_k is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["top_k"] = prompt_request.top_k
        if prompt_request.repeat_penalty is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["repeat_penalty"] = prompt_request.repeat_penalty
        if prompt_request.stop is not None:
            payload["options"] = payload.get("options", {})
            payload["options"]["stop"] = prompt_request.stop
        return payload

    async def iter_generate_sse(self, prompt_request: PromptRequest) -> AsyncIterator[str]:
        """
        Un événement SSE par token, envoyé dès qu'Ollama l'a produit.
        """
        payload = self._build_ollama_payload(prompt_request, stream=True)
        yield f"data: {json.dumps({'status': 'modele'}, ensure_ascii=False)}\n\n"

        def open_stream():
            return requests.post(
                f"{self.base_url.rstrip('/')}/api/generate",
                json=payload,
                stream=True,
                timeout=(15, 90),
            )

        def next_line(iterator):
            try:
                return next(iterator)
            except StopIteration:
                return None

        try:
            response = await asyncio.to_thread(open_stream)
            response.raise_for_status()
            lines = response.iter_lines(decode_unicode=True)
            full_response = ""
            while True:
                line = await asyncio.to_thread(next_line, lines)
                if line is None:
                    break
                if not line:
                    continue
                try:
                    chunk = json.loads(line)
                except json.JSONDecodeError:
                    continue
                err = chunk.get("error")
                if err:
                    yield f"data: {json.dumps({'error': str(err)}, ensure_ascii=False)}\n\n"
                    return
                message = chunk.get("message") if isinstance(chunk.get("message"), dict) else None
                thinking = chunk.get("thinking")
                if not thinking and message:
                    thinking = message.get("thinking")
                if thinking:
                    yield f"data: {json.dumps({'thinking': str(thinking)}, ensure_ascii=False)}\n\n"
                piece = chunk.get("response") or (message.get("content") if message else "")
                if piece:
                    full_response += str(piece)
                    yield f"data: {json.dumps({'token': str(piece)}, ensure_ascii=False)}\n\n"
                if chunk.get("done", False):
                    break
            yield (
                f"data: {json.dumps({'done': True, 'full': full_response, 'model': prompt_request.model or self.model}, ensure_ascii=False)}\n\n"
            )
        except requests.exceptions.Timeout:
            msg = "Ollama n'a rien envoyé pendant 90 s. Chargement bloqué ou modèle injoignable."
            yield f"data: {json.dumps({'error': msg}, ensure_ascii=False)}\n\n"
        except requests.exceptions.RequestException as e:
            yield f"data: {json.dumps({'error': f'Ollama: {str(e)}'}, ensure_ascii=False)}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)}, ensure_ascii=False)}\n\n"


# Instance globale du client Ollama
ollama_client = OllamaClient()
