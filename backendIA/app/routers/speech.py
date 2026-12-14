"""
Transcription audio pour le module Notes vocales.
Même jeton de service que /api/generate : le backend Node ne parle pas à Whisper en direct.
"""

import asyncio
import json
import tempfile
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse

from app.routers.generate import verify_gateway_token
from app.services import speech

router = APIRouter(prefix="/api/speech", tags=["speech"])


def fail(status_code, message, extra=None):
    body = {"ok": False, "message": message}
    if extra:
        body.update(extra)
    return JSONResponse(status_code=status_code, content=body)


async def store_upload(upload: UploadFile):
    suffix = Path(upload.filename or "audio.webm").suffix or ".webm"
    if len(suffix) > 8:
        suffix = ".webm"
    data = await upload.read()
    if not data:
        raise RuntimeError("Audio manquant.")
    handle = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
    handle.write(data)
    handle.close()
    return handle.name


@router.get("/status")
async def speech_status(_: None = Depends(verify_gateway_token)):
    return await asyncio.to_thread(speech.status)


@router.post("/transcribe")
async def speech_transcribe(
    _: None = Depends(verify_gateway_token),
    audio: UploadFile = File(...),
    model: str = Form("large-v3"),
    language: str = Form("fr"),
):
    path = None
    try:
        path = await store_upload(audio)
        result = await asyncio.to_thread(
            speech.transcribe_path, path, model or "large-v3", language or "fr"
        )
        return {"ok": True, **result}
    except Exception as error:
        return fail(500, str(error))
    finally:
        if path:
            Path(path).unlink(missing_ok=True)


@router.post("/transcribe/stream")
async def speech_transcribe_stream(
    _: None = Depends(verify_gateway_token),
    audio: UploadFile = File(...),
    model: str = Form("large-v3"),
    language: str = Form("fr"),
    voices: str = Form(""),
    threshold: float = Form(0.72),
):
    path = await store_upload(audio)
    try:
        parsed = json.loads(voices) if voices.strip() else []
    except json.JSONDecodeError:
        Path(path).unlink(missing_ok=True)
        return fail(400, "Voix illisibles.")
    if not isinstance(parsed, list):
        Path(path).unlink(missing_ok=True)
        return fail(400, "Voix illisibles.")

    async def generate():
        loop = asyncio.get_running_loop()
        queue = asyncio.Queue()

        def produce():
            try:
                for event in speech.iter_transcript(
                    path, model or "large-v3", language or "fr", parsed, threshold
                ):
                    loop.call_soon_threadsafe(queue.put_nowait, event)
            except Exception as error:
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "message": str(error)}
                )
            finally:
                Path(path).unlink(missing_ok=True)
                loop.call_soon_threadsafe(queue.put_nowait, None)

        worker = asyncio.create_task(asyncio.to_thread(produce))
        try:
            while True:
                event = await queue.get()
                if event is None:
                    break
                yield json.dumps(event, ensure_ascii=False) + "\n"
        finally:
            await worker

    return StreamingResponse(
        generate(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/embed")
async def speech_embed(
    _: None = Depends(verify_gateway_token),
    audio: UploadFile = File(...),
):
    path = None
    try:
        path = await store_upload(audio)
        result = await asyncio.to_thread(speech.embed_path, path)
        return {"ok": True, **result}
    except Exception as error:
        return fail(500, str(error))
    finally:
        if path:
            Path(path).unlink(missing_ok=True)


@router.post("/meeting")
async def speech_meeting(
    _: None = Depends(verify_gateway_token),
    audio: UploadFile = File(...),
    voices: str = Form("[]"),
    model: str = Form("large-v3"),
    language: str = Form("fr"),
    threshold: float = Form(0.72),
):
    path = None
    try:
        parsed = json.loads(voices or "[]")
        path = await store_upload(audio)
        result = await asyncio.to_thread(
            speech.meeting_path, path, parsed, model or "large-v3", language or "fr", threshold
        )
        return {"ok": True, **result}
    except Exception as error:
        return fail(500, str(error))
    finally:
        if path:
            Path(path).unlink(missing_ok=True)
