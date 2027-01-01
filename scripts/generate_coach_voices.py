#!/usr/bin/env python3
"""
Generate all 25 Sol Bloom Kickball Coach voice clips using Gemini 3.8 Flash TTS (`gemini-3.8-flash-tts`).

Usage:
  export GEMINI_API_KEY="your_api_key_from_aistudio"
  python3 scripts/generate_coach_voices.py
"""

import base64
import concurrent.futures
import json
import os
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'audio' / 'coach'
TMP_WAV_DIR = pathlib.Path('/tmp/sol_bloom_gemini_wavs')

MODEL = 'gemini-3.8-flash-tts'
VOICE = 'Gacrux'  # Mature, warm male studio voice ideal for Coach

# (clip_key, verbatim_transcript, speech_metadata_style)
COACH_CALLS = [
    ('playBall',       "Play ball! Let's go!",                                    'enthusiastic, loud outdoor sports coach starting a game'),
    ('strike',         'Strike!',                                                 'punchy, authoritative baseball umpire call'),
    ('strikeOut',      "Strike three! You're out!",                               'energetic, decisive baseball umpire strikeout call'),
    ('ballWide',       'Ball! Outside!',                                          'clear, firm outdoor umpire call'),
    ('ballBouncy',     'No bouncies! Ball!',                                      'firm, playful schoolyard coach enforcing the rule'),
    ('walk',           'Ball four! Take your base!',                              'encouraging, clear outdoor umpire call'),
    ('foul',           'Foul ball!',                                              'loud, projecting outdoor umpire call'),
    ('foulBunt',       'Short of the line! Foul ball!',                           'firm, energetic schoolyard coach call'),
    ('foulOut',        "Fifth foul! You're out!",                                 'decisive outdoor umpire call'),
    ('out',            "You're out!",                                             'punchy, energetic umpire out call'),
    ('pegOut',         "Pegged! You're out!",                                     'excited, lively schoolyard umpire call'),
    ('headShotSafe',   'Whoa, head shot! Safe!',                                  'protective, emphatic youth coach call'),
    ('caromOut',       "Carom catch! You're out!",                                'impressed, excited outdoor umpire call'),
    ('overthrow',      'One base on an overthrow! Stop right there!',             'loud, booming outdoor schoolyard coach shouting across the field'),
    ('safe',           'Safe!',                                                   'loud, emphatic umpire safe call'),
    ('homeRun',        'Home run!',                                               'thrilled, booming sports announcer celebration'),
    ('swishHR',        'Nothing but net! Automatic home run!',                    'amazed, joyful, laughing sports coach celebration'),
    ('waterBreak',     'Water break! Everybody hit the benches, grab some water!', 'loud, booming, caring coach shouting across the field'),
    ('gettingDark',    "It's getting dark soon! Two outs per side!",              'urgent, warm evening coach announcement'),
    ('streetlights',   'Streetlights are on! This is the last inning!',           'dramatic, loud evening coach announcement'),
    ('lastLicks',      'Here we go! Last licks!',                                 'hyped, rallying coach call'),
    ('toddlerOnField', 'Hold up! Little kid in the outfield!',                    'urgent, protective coach pausing play'),
    ('interference',   'Playground interference! Dead ball, take one base!',      'clear, authoritative referee ruling'),
    ('newKid',         'New player at the gate! Jump on in!',                     'welcoming, upbeat youth coach'),
    ('kidGoingHome',   'Dinner time! Have a good night, see ya tomorrow!',        'warm, friendly farewell across the park'),
]


def resolve_api_key() -> str:
    for env_name in ('GEMINI_API_KEY', 'GOOGLE_API_KEY'):
        val = os.environ.get(env_name, '').strip()
        if val:
            return val

    # Check ~/.config/gemini-api/config.yaml if present
    cfg_path = pathlib.Path.home() / '.config' / 'gemini-api' / 'config.yaml'
    if cfg_path.is_file():
        text = cfg_path.read_text(encoding='utf-8', errors='ignore')
        m = re.search(r'api[_-]?key\s*:\s*["\']?([A-Za-z0-9_\-]+)', text)
        if m:
            return m.group(1).strip()

    # Check common shell rc files for an exported GEMINI_API_KEY
    for rc in ('.bashrc', '.zshrc', '.profile', '.env'):
        for base in (ROOT, pathlib.Path.home()):
            p = base / rc
            if p.is_file():
                text = p.read_text(encoding='utf-8', errors='ignore')
                m = re.search(r'^(?:export\s+)?GEMINI_API_KEY\s*=\s*["\']?([A-Za-z0-9_\-]+)', text, re.M)
                if m:
                    return m.group(1).strip()
    return ''


def extract_audio_b64(resp_json: dict) -> str:
    if isinstance(resp_json.get('output_audio'), dict) and resp_json['output_audio'].get('data'):
        return resp_json['output_audio']['data']
    for step in resp_json.get('steps', []):
        if step.get('type') == 'model_output':
            for part in step.get('content', []):
                if part.get('type') == 'audio' and part.get('data'):
                    return part['data']
    raise RuntimeError(f"No audio content returned in response keys: {list(resp_json.keys())}")


def synthesize_one(api_key: str, key: str, transcript: str, style: str) -> str:
    url = 'https://generativelanguage.googleapis.com/v1beta/interactions'
    payload = {
        'model': MODEL,
        'store': False,
        'input': [{
            'type': 'user_input',
            'content': [{
                'type': 'text',
                'text': transcript,
                'annotations': [{
                    'type': 'speech_metadata',
                    'style': style,
                }],
            }],
        }],
        'response_format': {'type': 'audio'},
        'generation_config': {
            'speech_config': [{'voice': VOICE}],
        },
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode('utf-8'),
        headers={
            'x-goog-api-key': api_key,
            'Content-Type': 'application/json',
        },
        method='POST',
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            body = json.loads(resp.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', errors='ignore')[:400]
        raise RuntimeError(f"HTTP {e.code} on {key}: {detail}") from e

    audio_bytes = base64.b64decode(extract_audio_b64(body))
    wav_path = TMP_WAV_DIR / f'{key}.wav'
    wav_path.write_bytes(audio_bytes)

    mp3_path = OUT_DIR / f'{key}.mp3'
    subprocess.run(
        [
            'ffmpeg', '-y', '-loglevel', 'error',
            '-i', str(wav_path),
            '-af', 'silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB',
            '-codec:a', 'libmp3lame', '-b:a', '96k',
            str(mp3_path),
        ],
        check=True,
    )
    return f"Generated {key}.mp3 ({mp3_path.stat().st_size} bytes)"


def main() -> int:
    api_key = resolve_api_key()
    if not api_key:
        print(
            'MISSING_GEMINI_API_KEY: Set GEMINI_API_KEY in your environment (or .env) and re-run:\n'
            '  GEMINI_API_KEY="AIza..." python3 scripts/generate_coach_voices.py',
            file=sys.stderr,
        )
        return 3

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_WAV_DIR.mkdir(parents=True, exist_ok=True)

    print(f"Generating {len(COACH_CALLS)} Coach voice clips with {MODEL} (voice={VOICE})...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(synthesize_one, api_key, k, t, s) for k, t, s in COACH_CALLS]
        for fut in concurrent.futures.as_completed(futures):
            print(' ', fut.result())

    print(f'ALL {len(COACH_CALLS)} GEMINI TTS COACH VOICE CLIPS READY!')
    return 0


if __name__ == '__main__':
    sys.exit(main())
