# Vestra AI Background Removal Service

Standalone Python FastAPI service using `rembg` (default model: `isnet-general-use`) to remove backgrounds from clothing photos and return transparent PNGs.

## Prerequisites

- **Python**: **3.12 (64-bit) recommended** (supported: **3.11 – 3.13**).
  Download from https://www.python.org/downloads/windows/ and check **"Add python.exe to PATH"** during installation.
- **First-run download**: The first time the server starts with `isnet-general-use`, `rembg` downloads the ONNX model file (**~170 MB**) into your user cache (`%USERPROFILE%\.u2net\`). Startup may take a moment on that first run; subsequent starts load from disk.

## Setup & Run (Windows PowerShell)

Open a PowerShell terminal in the project root, then run:

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

> If PowerShell blocks script activation (`Activate.ps1`), run this once in your user session and retry activating:
> ```powershell
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```

### Optional: Use a Different `rembg` Model

Set `MODEL_NAME` before launching `uvicorn` (defaults to `isnet-general-use`):

```powershell
$env:MODEL_NAME="u2net"
uvicorn main:app --host 0.0.0.0 --port 8000
```

## Endpoints

- `GET /health` → `{"status": "ok"}`
- `POST /remove-background?trim=true` → accepts multipart `file` (`JPEG`, `PNG`, or `WebP`, max `10 MB`) and returns `image/png`.
  - Respects EXIF orientation and downscales longest side to at most `1024 px` before inference.
  - Trims transparent borders down to the object with `16 px` padding by default (`?trim=false` disables trimming).

## Testing

### 1. In the Browser (`/docs`)

1. Open http://localhost:8000/docs
2. Test **`GET /health`**: click **Try it out** → **Execute** → confirm `200` with `{"status": "ok"}`.
3. Test **`POST /remove-background`**: click **Try it out**, choose a `.jpg`, `.png`, or `.webp` image under `file` (optionally toggle `trim`), click **Execute**, and click **Download file** on the response to inspect the transparent PNG.

### 2. Using the Test Script

From `ai-service` (with `.venv` activated):

```powershell
python test_remove.py C:\path\to\shirt.jpg
```

This writes `out.png` in the current folder. Pass `--no-trim` to keep full canvas dimensions (`?trim=false`).
