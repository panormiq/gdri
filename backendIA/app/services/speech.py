"""
Transcription et reconnaissance vocale, exécutées dans backendIA.
Whisper utilise le GPU. L'empreinte des voix reste sur CPU pour laisser la VRAM à Whisper.
"""

import os
import shutil
import subprocess
import sysconfig
import tempfile
import threading
import wave
from pathlib import Path

_lock = threading.Lock()


def compat_pyav():
    """PyAV 19 a retiré metadata_errors, que faster-whisper 1.2.1 envoie encore."""
    try:
        import av
    except Exception:
        return
    current = av.open
    if getattr(current, "_voice_compat", False):
        return

    def open_compat(*args, **kwargs):
        kwargs.pop("metadata_errors", None)
        kwargs.pop("metadata_encoding", None)
        return current(*args, **kwargs)

    open_compat._voice_compat = True
    av.open = open_compat


compat_pyav()


def register_cuda_dlls():
    """cublas64_12.dll arrive avec le paquet pip, pas dans le dossier de ctranslate2."""
    if os.name != "nt":
        return
    site = sysconfig.get_paths().get("purelib") or ""
    bins = [
        Path(site) / "nvidia" / "cublas" / "bin",
        Path(site) / "nvidia" / "cuda_runtime" / "bin",
        Path(site) / "nvidia" / "cuda_nvrtc" / "bin",
    ]
    for folder in bins:
        if not folder.is_dir():
            continue
        try:
            os.add_dll_directory(str(folder))
        except OSError:
            pass
        os.environ["PATH"] = str(folder) + os.pathsep + os.environ.get("PATH", "")


register_cuda_dlls()


def cuda_ready():
    try:
        import ctranslate2
        return ctranslate2.get_cuda_device_count() > 0
    except Exception:
        return False


def import_ok(name):
    try:
        __import__(name)
        return True
    except Exception:
        return False


def status(model="large-v3"):
    whisper = import_ok("faster_whisper")
    speakers = import_ok("resemblyzer")
    ffmpeg = shutil.which("ffmpeg") is not None
    cuda = cuda_ready()
    parts = []
    if not ffmpeg:
        parts.append("ffmpeg est absent du PATH du backend IA.")
    if not whisper:
        parts.append("faster-whisper n'est pas installé dans le backend IA (requirements-speech.txt).")
    if not speakers:
        parts.append("resemblyzer n'est pas installé : la reconnaissance des voix est inactive.")
    if not parts:
        parts.append("Moteur vocal prêt" + (" sur GPU." if cuda else " sur CPU."))
    return {
        "ok": whisper and ffmpeg,
        "ffmpeg": ffmpeg,
        "whisper": whisper,
        "speakers": speakers,
        "cuda": cuda,
        "device": "cuda" if cuda else "cpu",
        "model": model,
        "message": " ".join(parts),
    }


def to_wav(src):
    if not shutil.which("ffmpeg"):
        raise RuntimeError("ffmpeg est introuvable sur le backend IA.")
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    dest = tmp.name
    proc = subprocess.run(
        ["ffmpeg", "-y", "-i", str(src), "-ac", "1", "-ar", "16000", "-f", "wav", dest],
        capture_output=True,
    )
    if proc.returncode != 0 or not Path(dest).exists():
        err = (proc.stderr or b"").decode("utf-8", errors="replace")[-400:]
        raise RuntimeError("Conversion audio impossible. " + err)
    return dest


def read_wav(path):
    import numpy as np
    with wave.open(path, "rb") as handle:
        rate = handle.getframerate()
        frames = handle.readframes(handle.getnframes())
        channels = handle.getnchannels()
    samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if channels > 1:
        samples = samples.reshape(-1, channels).mean(axis=1)
    return samples, rate


def pick_device():
    if cuda_ready():
        return "cuda", "int8_float16"
    return "cpu", "int8"


def load_model(name):
    from faster_whisper import WhisperModel
    device, compute = pick_device()
    chain = [name]
    for fallback in ("medium", "small"):
        if fallback not in chain:
            chain.append(fallback)
    last = None
    for candidate in chain:
        try:
            return WhisperModel(candidate, device=device, compute_type=compute), candidate
        except Exception as error:
            last = error
            text = str(error).lower()
            if "memory" not in text and "cuda" not in text and "cublas" not in text:
                break
    raise RuntimeError("Modèle Whisper indisponible : " + str(last))


def transcribe_file(path, model_name, language):
    model, used = load_model(model_name)
    segments, info = model.transcribe(
        path,
        language=language or None,
        vad_filter=True,
        beam_size=5,
    )
    rows = []
    for segment in segments:
        text = (segment.text or "").strip()
        if not text:
            continue
        rows.append({
            "start": round(float(segment.start), 2),
            "end": round(float(segment.end), 2),
            "text": text,
        })
    duration = float(getattr(info, "duration", 0) or 0)
    if not duration and rows:
        duration = rows[-1]["end"]
    return {
        "text": " ".join(row["text"] for row in rows).strip(),
        "language": getattr(info, "language", language) or language or "fr",
        "duration": round(duration, 2),
        "model": used,
        "segments": rows,
    }


def iter_transcript(path, model_name, language, voices=None, threshold=0.72):
    """Produit les phrases au fil de la transcription, une par une."""
    voices = voices or []
    with _lock:
        yield {"type": "status", "message": "Préparation de l'audio…"}
        wav_path = to_wav(path)
        try:
            samples = None
            rate = 16000
            voice_encoder = None
            if voices:
                samples, rate = read_wav(wav_path)
                voice_encoder = encoder()
            yield {"type": "status", "message": "Chargement du modèle…"}
            model, used = load_model(model_name)
            segments, info = model.transcribe(
                wav_path,
                language=language or None,
                vad_filter=True,
                beam_size=5,
            )
            language_name = getattr(info, "language", language) or language or "fr"
            duration = float(getattr(info, "duration", 0) or 0)
            previous_id = ""
            previous_name = ""
            last_end = 0
            yield {"type": "status", "message": "Transcription…"}
            for segment in segments:
                text = (segment.text or "").strip()
                if not text:
                    continue
                start = round(float(segment.start), 2)
                end = round(float(segment.end), 2)
                last_end = end
                row = {
                    "type": "segment",
                    "start": start,
                    "end": end,
                    "text": text,
                    "model": used,
                    "language": language_name,
                }
                if voice_encoder is not None and samples is not None:
                    speaker_id = ""
                    speaker_name = "Inconnu"
                    if (end - start) < 0.8 and previous_name:
                        speaker_id = previous_id
                        speaker_name = previous_name
                    else:
                        a = max(0, int(start * rate))
                        b = min(len(samples), int(end * rate))
                        vector = embed_wav(samples[a:b], rate, voice_encoder)
                        if vector is not None:
                            speaker_id, speaker_name, _score = match_speaker(vector, voices, threshold)
                    if speaker_name and speaker_name != "Inconnu":
                        previous_id = speaker_id
                        previous_name = speaker_name
                    row["speakerId"] = speaker_id
                    row["speakerName"] = speaker_name
                yield row
            if not duration:
                duration = last_end
            yield {
                "type": "done",
                "language": language_name,
                "duration": round(duration, 2),
                "model": used,
            }
        finally:
            Path(wav_path).unlink(missing_ok=True)


def encoder():
    from resemblyzer import VoiceEncoder
    return VoiceEncoder(device="cpu", verbose=False)


def embed_wav(samples, rate, voice_encoder):
    from resemblyzer import preprocess_wav
    if samples is None or len(samples) < int(rate * 0.8):
        return None
    prepared = preprocess_wav(samples, source_sr=rate)
    if prepared is None or len(prepared) < 1600:
        return None
    vector = voice_encoder.embed_utterance(prepared)
    return [round(float(value), 6) for value in vector]


def cosine(left, right):
    import numpy as np
    a = np.asarray(left, dtype=np.float32)
    b = np.asarray(right, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0:
        return 0.0
    return float(np.dot(a, b) / denom)


def match_speaker(vector, voices, threshold):
    best_id = ""
    best_name = ""
    best_score = -1.0
    for voice in voices:
        embedding = voice.get("embedding") or []
        if not embedding:
            continue
        score = cosine(vector, embedding)
        if score > best_score:
            best_score = score
            best_id = str(voice.get("id") or "")
            best_name = str(voice.get("name") or "")
    if best_score < threshold:
        return "", "Inconnu", round(best_score, 3)
    return best_id, best_name or "Inconnu", round(best_score, 3)


def label_meeting(wav_path, voices, model_name, language, threshold):
    if not isinstance(voices, list):
        raise RuntimeError("Liste de voix invalide.")
    result = transcribe_file(wav_path, model_name, language)
    samples, rate = read_wav(wav_path)
    voice_encoder = encoder()
    labeled = []
    previous_id = ""
    previous_name = ""
    for row in result["segments"]:
        start = max(0, int(row["start"] * rate))
        end = min(len(samples), int(row["end"] * rate))
        chunk = samples[start:end]
        speaker_id = ""
        speaker_name = "Inconnu"
        score = 0
        if (row["end"] - row["start"]) < 0.8 and previous_name:
            speaker_id = previous_id
            speaker_name = previous_name
        else:
            vector = embed_wav(chunk, rate, voice_encoder)
            if vector is not None:
                speaker_id, speaker_name, score = match_speaker(vector, voices, threshold)
        if speaker_name and speaker_name != "Inconnu":
            previous_id = speaker_id
            previous_name = speaker_name
        labeled.append({
            "start": row["start"],
            "end": row["end"],
            "text": row["text"],
            "speakerId": speaker_id,
            "speakerName": speaker_name,
            "score": score,
        })
    result["segments"] = labeled
    return result


def embed_file(path):
    wav_path = to_wav(path)
    try:
        samples, rate = read_wav(wav_path)
        vector = embed_wav(samples, rate, encoder())
        if not vector:
            raise RuntimeError("Échantillon trop court pour reconnaître la voix.")
        return {"embedding": vector, "seconds": round(len(samples) / float(rate), 2)}
    finally:
        Path(wav_path).unlink(missing_ok=True)


def transcribe_path(path, model_name, language):
    with _lock:
        wav_path = to_wav(path)
        try:
            return transcribe_file(wav_path, model_name, language)
        finally:
            Path(wav_path).unlink(missing_ok=True)


def meeting_path(path, voices, model_name, language, threshold):
    with _lock:
        wav_path = to_wav(path)
        try:
            return label_meeting(wav_path, voices, model_name, language, threshold)
        finally:
            Path(wav_path).unlink(missing_ok=True)


def embed_path(path):
    with _lock:
        return embed_file(path)
