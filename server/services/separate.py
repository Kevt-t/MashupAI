"""
Stem separation + mashup script using Demucs.

Usage:
    python separate.py <trackA_path> <trackB_path> <output_path>

Strategy:
    1. Separate both tracks into stems (vocals, drums, bass, other)
    2. Take vocals from Track A + drums/bass/other from Track B
    3. Mix them together with balanced levels
    4. Output as WAV
"""

import sys
import os
import subprocess
import tempfile

import torch
import numpy as np
import soundfile as sf
from demucs.pretrained import get_model
from demucs.apply import apply_model

SAMPLE_RATE = 44100
MAX_DURATION_SECONDS = 180

# Find ffmpeg binary
def _find_ffmpeg():
    """Search common locations for ffmpeg."""
    # Try PATH first
    try:
        subprocess.run(["ffmpeg", "-version"], capture_output=True, check=True)
        return "ffmpeg"
    except (FileNotFoundError, subprocess.CalledProcessError):
        pass
    # Search WinGet packages directory
    pkg_dir = os.path.join(os.environ.get("LOCALAPPDATA", ""), "Microsoft", "WinGet", "Packages")
    if os.path.isdir(pkg_dir):
        for entry in os.listdir(pkg_dir):
            if "FFmpeg" in entry:
                entry_dir = os.path.join(pkg_dir, entry)
                for sub in os.listdir(entry_dir):
                    candidate = os.path.join(entry_dir, sub, "bin", "ffmpeg.exe")
                    if os.path.isfile(candidate):
                        return candidate
    raise RuntimeError("ffmpeg not found. Install it and ensure it is on PATH.")

FFMPEG_BIN = _find_ffmpeg()


def load_audio(path):
    """Load audio file using ffmpeg to decode, then convert to torch tensor."""
    # Use ffmpeg to convert any format to raw PCM wav that soundfile can read
    tmp = tempfile.NamedTemporaryFile(suffix=".wav", delete=False)
    tmp.close()
    try:
        cmd = [
            FFMPEG_BIN or "ffmpeg", "-y", "-i", path,
            "-ar", str(SAMPLE_RATE), "-ac", "2", "-f", "wav",
            "-t", str(MAX_DURATION_SECONDS),
            tmp.name
        ]
        subprocess.run(cmd, capture_output=True, check=True)
        data, sr = sf.read(tmp.name, dtype="float32")
    finally:
        os.unlink(tmp.name)

    # data shape: (samples, channels) -> transpose to (channels, samples)
    wav = torch.from_numpy(data.T)
    # Ensure stereo
    if wav.shape[0] == 1:
        wav = wav.repeat(2, 1)
    elif wav.shape[0] > 2:
        wav = wav[:2]
    return wav


def separate_stems(model, audio):
    """Run Demucs separation. Returns dict of stem_name -> tensor."""
    # apply_model expects (batch, channels, samples)
    ref = audio.mean(0)
    audio_3d = audio.unsqueeze(0)

    with torch.no_grad():
        sources = apply_model(model, audio_3d, device="cpu", shifts=1, overlap=0.25)

    # sources shape: (batch, num_sources, channels, samples)
    sources = sources[0]  # remove batch dim

    stem_names = model.sources  # e.g. ['drums', 'bass', 'other', 'vocals']
    stems = {}
    for i, name in enumerate(stem_names):
        stems[name] = sources[i]

    return stems


def mix_stems(stems_a, stems_b, len_a, len_b):
    """
    Create mashup: vocals from A + instrumentals from B.

    If Track A has weak vocals, fall back to a 50/50 blend.
    """
    # Get the target length (use the longer track)
    target_len = max(len_a, len_b)

    def pad_to(tensor, length):
        if tensor.shape[1] < length:
            padding = torch.zeros(tensor.shape[0], length - tensor.shape[1])
            return torch.cat([tensor, padding], dim=1)
        return tensor[:, :length]

    # Vocals from Track A
    vocals_a = pad_to(stems_a["vocals"], target_len)

    # Instrumentals from Track B (drums + bass + other)
    drums_b = pad_to(stems_b["drums"], target_len)
    bass_b = pad_to(stems_b["bass"], target_len)
    other_b = pad_to(stems_b["other"], target_len)
    instrumentals_b = drums_b + bass_b + other_b

    # Check if vocals are present (energy check)
    vocal_energy = vocals_a.abs().mean().item()
    instrumental_energy = instrumentals_b.abs().mean().item()

    if vocal_energy < 0.001:
        # No meaningful vocals in Track A — do a 50/50 blend instead
        print("[mashup] Track A has weak vocals, blending all stems equally", file=sys.stderr)
        all_a = sum(pad_to(s, target_len) for s in stems_a.values())
        all_b = sum(pad_to(s, target_len) for s in stems_b.values())
        mixed = all_a * 0.5 + all_b * 0.5
    else:
        # Vocals from A at slightly boosted level + instrumentals from B
        mixed = vocals_a * 1.2 + instrumentals_b * 0.85

    # Normalize to prevent clipping
    peak = mixed.abs().max()
    if peak > 0.95:
        mixed = mixed * (0.95 / peak)

    # Fade out last 3 seconds
    fade_samples = 3 * SAMPLE_RATE
    if mixed.shape[1] > fade_samples:
        fade = torch.linspace(1.0, 0.0, fade_samples)
        mixed[:, -fade_samples:] *= fade

    return mixed


def main():
    if len(sys.argv) != 4:
        print("Usage: python separate.py <trackA> <trackB> <output>", file=sys.stderr)
        sys.exit(1)

    track_a_path, track_b_path, output_path = sys.argv[1], sys.argv[2], sys.argv[3]

    print("[mashup] Loading model...", file=sys.stderr)
    model = get_model("htdemucs")
    model.eval()

    print("[mashup] Loading Track A...", file=sys.stderr)
    audio_a = load_audio(track_a_path)

    print("[mashup] Loading Track B...", file=sys.stderr)
    audio_b = load_audio(track_b_path)

    print("[mashup] Separating stems for Track A...", file=sys.stderr)
    stems_a = separate_stems(model, audio_a)

    print("[mashup] Separating stems for Track B...", file=sys.stderr)
    stems_b = separate_stems(model, audio_b)

    print("[mashup] Mixing mashup...", file=sys.stderr)
    mixed = mix_stems(stems_a, stems_b, audio_a.shape[1], audio_b.shape[1])

    print("[mashup] Saving output...", file=sys.stderr)
    # Convert (channels, samples) -> (samples, channels) for soundfile
    out_np = mixed.numpy().T
    sf.write(output_path, out_np, SAMPLE_RATE)

    print("[mashup] Done!", file=sys.stderr)


if __name__ == "__main__":
    main()
