from contextlib import asynccontextmanager
import gc
from io import BytesIO
import logging
import os
from typing import Literal

import cv2
from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageChops, ImageFilter, ImageOps, UnidentifiedImageError
from rembg import remove
from rembg.sessions import sessions_class
from rembg.sessions.u2net import U2netSession

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("vestra.ai_service")

MODEL_NAME = (
    os.getenv("MODEL_NAME", "isnet-general-use").strip() or "isnet-general-use"
)
CLOTH_MODEL_NAME = (
    os.getenv("CLOTH_MODEL_NAME", "u2net_cloth_seg").strip() or "u2net_cloth_seg"
)
MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_IMAGE_SIDE = 1024
TRIM_PADDING_PX = 16
ALPHA_CUTOFF = 40
MIN_BLOB_RATIO = 0.03
EDGE_BLUR_RADIUS = 1
ALPHA_BBOX_THRESHOLD = 10
COMBINED_FALLBACK_MIN_RATIO = 0.15
MASK_MORPH_KERNEL = np.ones((3, 3), dtype=np.uint8)

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}
ALLOWED_PIL_FORMATS = {"JPEG", "PNG", "WEBP"}

CutoutMode = Literal["combined", "isnet", "cloth"]
ClothClass = Literal["upper", "lower"]

CATEGORY_MODE_MAP: dict[str, CutoutMode] = {
    "tops": "combined",
    "bottoms": "combined",
    "dresses": "combined",
    "ethnic": "combined",
    "outerwear": "combined",
    "footwear": "isnet",
    "bags": "isnet",
    "accessories": "isnet",
}

CATEGORY_CLOTH_CLASS_MAP: dict[str, ClothClass | None] = {
    "tops": "upper",
    "outerwear": "upper",
    "bottoms": "lower",
    "dresses": None,
    "ethnic": None,
}


class InvalidImageError(Exception):
    """Raised when uploaded bytes cannot be decoded as a supported image."""


def _resolve_cutout_mode(
    mode: CutoutMode | None,
    category: str | None,
) -> tuple[CutoutMode, str | None]:
    """Validate optional category and resolve the segmentation mode and category."""
    normalized_category: str | None = None
    if category is not None:
        normalized_category = category.strip().lower()
        if normalized_category not in CATEGORY_MODE_MAP:
            allowed = ", ".join(CATEGORY_MODE_MAP)
            raise HTTPException(
                status_code=400,
                detail=f"Unknown category '{category}'. Allowed categories: {allowed}.",
            )

    if mode is not None:
        return mode, normalized_category
    if normalized_category is not None:
        return CATEGORY_MODE_MAP[normalized_category], normalized_category
    return "combined", None


def _create_session(model_name: str):
    """Create a rembg session with bounded ONNX Runtime CPU memory settings."""
    sess_opts = ort.SessionOptions()
    sess_opts.enable_cpu_mem_arena = False
    sess_opts.enable_mem_pattern = False
    sess_opts.intra_op_num_threads = 2

    session_class = U2netSession
    for candidate in sessions_class:
        if candidate.name() == model_name:
            session_class = candidate
            break

    return session_class(model_name, sess_opts, providers=None)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(
        "Loading background removal models '%s' and '%s'...",
        MODEL_NAME,
        CLOTH_MODEL_NAME,
    )
    try:
        app.state.isnet_session = await run_in_threadpool(
            _create_session, MODEL_NAME
        )
        app.state.cloth_session = await run_in_threadpool(
            _create_session, CLOTH_MODEL_NAME
        )
        logger.info("Both rembg models loaded successfully.")
    except Exception:
        logger.exception("Failed to load rembg models at startup.")
        app.state.isnet_session = None
        app.state.cloth_session = None
    yield


app = FastAPI(
    title="Vestra Background Removal Service",
    version="1.1.0",
    lifespan=lifespan,
)

# Permissive CORS for local mobile/web development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Cutout-Mode"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    for err in exc.errors():
        loc = err.get("loc", ())
        if "file" in loc:
            return JSONResponse(
                status_code=400,
                content={
                    "detail": "Missing or invalid 'file' upload. Send JPEG, PNG, or WebP."
                },
            )
    return JSONResponse(
        status_code=400,
        content={"detail": "Invalid request parameters."},
    )


def _get_isnet_mask(image: Image.Image, session: object) -> np.ndarray:
    mask_img = None
    mask_gray = None
    try:
        mask_img = remove(image, session=session, only_mask=True)
        mask_gray = mask_img if mask_img.mode == "L" else mask_img.convert("L")
        return np.array(mask_gray, dtype=np.uint8, copy=True)
    finally:
        if mask_gray is not None and mask_gray is not mask_img:
            mask_gray.close()
        if mask_img is not None:
            mask_img.close()
        del mask_gray, mask_img


def _get_cloth_mask(
    image: Image.Image,
    session: object,
    cloth_class: ClothClass | None = None,
) -> np.ndarray:
    # u2net_cloth_seg returns [upper, lower, full] stacked vertically unless cloth_category is set.
    raw_mask = None
    gray_mask = None
    resized = None
    arr = None
    slices = None
    try:
        remove_kwargs: dict[str, object] = {"session": session, "only_mask": True}
        if cloth_class is not None:
            remove_kwargs["cloth_category"] = cloth_class
        raw_mask = remove(image, **remove_kwargs)
        gray_mask = raw_mask if raw_mask.mode == "L" else raw_mask.convert("L")
        arr = np.array(gray_mask, dtype=np.uint8, copy=True)
        expected_height = image.height
        if arr.shape[0] == expected_height * 3 and arr.shape[1] == image.width:
            slices = np.array_split(arr, 3, axis=0)
            if cloth_class == "upper":
                return slices[0].copy()
            if cloth_class == "lower":
                return slices[1].copy()
            return np.maximum.reduce(slices)
        if arr.shape[:2] != (expected_height, image.width):
            resized = gray_mask.resize(image.size, Image.Resampling.BILINEAR)
            return np.array(resized, dtype=np.uint8, copy=True)
        result = arr
        arr = None
        return result
    finally:
        if resized is not None:
            resized.close()
        if gray_mask is not None and gray_mask is not raw_mask:
            gray_mask.close()
        if raw_mask is not None:
            raw_mask.close()
        del resized, gray_mask, raw_mask, slices, arr


def _clean_mask(mask_arr: np.ndarray) -> Image.Image:
    cleaned = mask_arr.copy()
    opened = None
    eroded = None
    binary = None
    labels = None
    stats = None
    keep = None
    mask_image = None
    try:
        cleaned[cleaned < ALPHA_CUTOFF] = 0

        # Remove thin strings/wires and detach narrow protrusions before blob filtering.
        opened = cv2.morphologyEx(cleaned, cv2.MORPH_OPEN, MASK_MORPH_KERNEL)
        del cleaned
        cleaned = opened
        opened = None

        binary = (cleaned > 0).astype(np.uint8)
        num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(
            binary, connectivity=8
        )
        if num_labels > 1:
            areas = stats[1:, cv2.CC_STAT_AREA]
            largest_area = int(areas.max())
            if largest_area > 0:
                min_area = largest_area * MIN_BLOB_RATIO
                keep = np.zeros(num_labels, dtype=bool)
                for label_idx, area in enumerate(areas, start=1):
                    if area >= min_area:
                        keep[label_idx] = True
                cleaned[~keep[labels]] = 0

        # Shave 1px around the silhouette to strip dark background halos.
        eroded = cv2.erode(cleaned, MASK_MORPH_KERNEL, iterations=1)
        del cleaned
        cleaned = eroded
        eroded = None

        mask_image = Image.fromarray(cleaned, mode="L")
        return mask_image.filter(ImageFilter.GaussianBlur(radius=EDGE_BLUR_RADIUS))
    finally:
        if mask_image is not None:
            mask_image.close()
        del mask_image, keep, stats, labels, binary, eroded, opened, cleaned


def _trim_transparent_borders(image: Image.Image, padding: int) -> Image.Image:
    alpha = None
    mask = None
    try:
        alpha = image.getchannel("A")
        mask = alpha.point(lambda value: 255 if value > ALPHA_BBOX_THRESHOLD else 0)
        bbox = mask.getbbox() or alpha.getbbox()
        if bbox is None:
            return image

        left, top, right, bottom = bbox
        width, height = image.size
        crop_box = (
            max(0, left - padding),
            max(0, top - padding),
            min(width, right + padding),
            min(height, bottom + padding),
        )
        return image.crop(crop_box)
    finally:
        if mask is not None:
            mask.close()
        if alpha is not None:
            alpha.close()
        del mask, alpha


def _process_image_sync(
    raw_bytes: bytes,
    isnet_session: object,
    cloth_session: object,
    trim: bool,
    mode: CutoutMode,
    category: str | None = None,
) -> tuple[bytes, CutoutMode]:
    oriented = None
    prepared = None
    isnet_mask = None
    cloth_mask = None
    raw_mask = None
    cleaned_mask = None
    cleaned_arr = None
    source_alpha = None
    final_alpha = None
    result = None
    trimmed = None
    output_buffer = None

    try:
        try:
            with BytesIO(raw_bytes) as input_buffer, Image.open(input_buffer) as opened:
                if opened.format not in ALLOWED_PIL_FORMATS:
                    raise InvalidImageError(
                        "Unsupported image format. Please upload a JPEG, PNG, or WebP image."
                    )
                oriented = ImageOps.exif_transpose(opened)
                prepared = oriented.convert("RGBA")
        except InvalidImageError:
            raise
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
            raise InvalidImageError("Invalid or corrupted image file.") from exc
        finally:
            if oriented is not None and oriented is not prepared:
                oriented.close()
            oriented = None

        if max(prepared.size) > MAX_IMAGE_SIDE:
            prepared.thumbnail(
                (MAX_IMAGE_SIDE, MAX_IMAGE_SIDE), Image.Resampling.LANCZOS
            )

        cloth_class = (
            CATEGORY_CLOTH_CLASS_MAP.get(category) if category is not None else None
        )
        used_mode: CutoutMode = mode
        if mode == "isnet":
            raw_mask = _get_isnet_mask(prepared, isnet_session)
            cleaned_mask = _clean_mask(raw_mask)
            del raw_mask
            raw_mask = None
        elif mode == "cloth":
            raw_mask = _get_cloth_mask(prepared, cloth_session, cloth_class)
            cleaned_mask = _clean_mask(raw_mask)
            del raw_mask
            raw_mask = None
        else:
            isnet_mask = _get_isnet_mask(prepared, isnet_session)
            cloth_mask = _get_cloth_mask(prepared, cloth_session, cloth_class)
            raw_mask = np.minimum(isnet_mask, cloth_mask)
            del cloth_mask
            cloth_mask = None

            cleaned_mask = _clean_mask(raw_mask)
            del raw_mask
            raw_mask = None

            isnet_kept_pixels = int(np.count_nonzero(isnet_mask >= ALPHA_CUTOFF))
            cleaned_arr = np.asarray(cleaned_mask)
            combined_kept_pixels = int(np.count_nonzero(cleaned_arr >= ALPHA_CUTOFF))
            del cleaned_arr
            cleaned_arr = None

            if (
                isnet_kept_pixels > 0
                and combined_kept_pixels
                < isnet_kept_pixels * COMBINED_FALLBACK_MIN_RATIO
            ):
                logger.info(
                    "Combined mask kept %d/%d isnet pixels (<%.0f%%); falling back to isnet.",
                    combined_kept_pixels,
                    isnet_kept_pixels,
                    COMBINED_FALLBACK_MIN_RATIO * 100,
                )
                cleaned_mask.close()
                cleaned_mask = _clean_mask(isnet_mask)
                used_mode = "isnet"

            del isnet_mask
            isnet_mask = None

        result = prepared.copy()
        source_alpha = prepared.getchannel("A")
        prepared.close()
        prepared = None

        final_alpha = ImageChops.darker(source_alpha, cleaned_mask)
        source_alpha.close()
        cleaned_mask.close()
        source_alpha = None
        cleaned_mask = None

        result.putalpha(final_alpha)
        final_alpha.close()
        final_alpha = None

        if trim:
            trimmed = _trim_transparent_borders(result, TRIM_PADDING_PX)
            if trimmed is not result:
                result.close()
            result = trimmed
            trimmed = None

        output_buffer = BytesIO()
        result.save(output_buffer, format="PNG")
        return output_buffer.getvalue(), used_mode
    finally:
        for img in (
            oriented,
            prepared,
            cleaned_mask,
            source_alpha,
            final_alpha,
            result,
            trimmed,
        ):
            if img is not None:
                try:
                    img.close()
                except Exception:
                    pass
        if output_buffer is not None:
            output_buffer.close()
        del (
            oriented,
            prepared,
            isnet_mask,
            cloth_mask,
            raw_mask,
            cleaned_mask,
            cleaned_arr,
            source_alpha,
            final_alpha,
            result,
            trimmed,
            output_buffer,
        )


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.post("/remove-background")
async def remove_background(
    request: Request,
    file: UploadFile = File(...),
    trim: bool = Query(
        default=True,
        description="Crop transparent borders down to the visible object with ~16 px padding.",
    ),
    mode: CutoutMode | None = Query(
        default=None,
        description="Optional segmentation mode override: combined, isnet, or cloth.",
    ),
    category: str | None = Query(
        default=None,
        description=(
            "Optional item category: tops, bottoms, dresses, ethnic, outerwear, "
            "footwear, bags, accessories."
        ),
    ),
):
    resolved_mode, normalized_category = _resolve_cutout_mode(mode, category)

    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing image filename.")

    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if (
        content_type
        and content_type != "application/octet-stream"
        and content_type not in ALLOWED_CONTENT_TYPES
    ):
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Allowed types: JPEG, PNG, WebP.",
        )

    raw_bytes = await file.read(MAX_FILE_BYTES + 1)
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=413,
            detail="File is too large. Maximum allowed size is 10 MB.",
        )

    isnet_session = getattr(request.app.state, "isnet_session", None)
    cloth_session = getattr(request.app.state, "cloth_session", None)
    if (
        (resolved_mode in ("combined", "isnet") and isnet_session is None)
        or (resolved_mode in ("combined", "cloth") and cloth_session is None)
    ):
        raise HTTPException(
            status_code=500,
            detail="Background removal models failed to initialize.",
        )

    try:
        png_bytes, used_mode = await run_in_threadpool(
            _process_image_sync,
            raw_bytes,
            isnet_session,
            cloth_session,
            trim,
            resolved_mode,
            normalized_category,
        )
    except InvalidImageError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception:
        logger.exception("Unexpected error during background removal.")
        raise HTTPException(
            status_code=500,
            detail="Failed to process image.",
        )
    finally:
        del raw_bytes
        gc.collect()

    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"X-Cutout-Mode": used_mode},
    )
