"""Quick CLI test script for the Vestra background removal service."""

import argparse
import mimetypes
from pathlib import Path
import sys
import urllib.error
import urllib.request
import uuid


def build_multipart_body(field_name: str, file_path: Path) -> tuple[bytes, str]:
    boundary = f"----VestraBoundary{uuid.uuid4().hex}"
    mime_type, _ = mimetypes.guess_type(file_path.name)
    content_type = mime_type or "application/octet-stream"
    file_bytes = file_path.read_bytes()

    parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        (
            f'Content-Disposition: form-data; name="{field_name}"; '
            f'filename="{file_path.name}"\r\n'
        ).encode("utf-8"),
        f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"),
        file_bytes,
        f"\r\n--{boundary}--\r\n".encode("utf-8"),
    ]
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Send an image to POST /remove-background and save the PNG result."
    )
    parser.add_argument("image_path", help="Path to a JPEG, PNG, or WebP image")
    parser.add_argument(
        "--out",
        default="out.png",
        help="Output PNG path (default: out.png)",
    )
    parser.add_argument(
        "--url",
        default="http://localhost:8000",
        help="Service base URL (default: http://localhost:8000)",
    )
    parser.add_argument(
        "--no-trim",
        action="store_true",
        help="Disable transparent border trimming (?trim=false)",
    )
    args = parser.parse_args()

    input_path = Path(args.image_path)
    if not input_path.is_file():
        print(f"Error: file not found: {input_path}", file=sys.stderr)
        return 1

    trim_flag = "false" if args.no_trim else "true"
    endpoint = f"{args.url.rstrip('/')}/remove-background?trim={trim_flag}"

    body, content_type = build_multipart_body("file", input_path)
    request = urllib.request.Request(
        endpoint,
        data=body,
        method="POST",
        headers={"Content-Type": content_type},
    )

    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            png_bytes = response.read()
    except urllib.error.HTTPError as exc:
        error_body = exc.read().decode("utf-8", errors="replace")
        print(f"HTTP {exc.code}: {error_body}", file=sys.stderr)
        return 1
    except urllib.error.URLError as exc:
        print(f"Connection error: {exc.reason}", file=sys.stderr)
        return 1

    out_path = Path(args.out)
    out_path.write_bytes(png_bytes)
    print(f"Saved transparent PNG to {out_path.resolve()} ({len(png_bytes)} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
