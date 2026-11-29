import io
import re
import xml.etree.ElementTree as ET
import zipfile

from app.core.config import settings

MIME_TO_EXTENSIONS: dict[str, list[str]] = {
    "image/jpeg": ["jpg", "jpeg"],
    "image/png": ["png"],
    "image/gif": ["gif"],
    "image/webp": ["webp"],
    "image/x-icon": ["ico"],
    "image/bmp": ["bmp"],
    "image/tiff": ["tiff", "tif"],
    "image/svg+xml": ["svg"],
    "video/mp4": ["mp4"],
    "video/quicktime": ["mov"],
    "video/webm": ["webm"],
    "video/x-m4v": ["m4v"],
    "video/3gpp": ["3gp"],
    "application/pdf": ["pdf"],
    "application/msword": ["doc"],
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
    "application/vnd.ms-excel": ["xls"],
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
    "text/csv": ["csv"],
    "text/plain": ["txt"],
    "text/markdown": ["md"],
    "application/json": ["json"],
    "application/zip": ["zip"],
}

ALLOWED_EXTENSIONS: set[str] = {
    ext for exts in MIME_TO_EXTENSIONS.values() for ext in exts
}

IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "gif", "webp", "ico", "bmp", "tiff", "tif", "svg"}
VIDEO_EXTENSIONS = {"mp4", "mov", "webm", "m4v", "3gp"}
DOCUMENT_EXTENSIONS = {"pdf", "doc", "docx", "xls", "xlsx", "csv", "txt", "md", "json", "zip"}



class MediaValidationError(ValueError):
    """Validation failure during media upload."""
    pass


def extract_extension(filename: str | None) -> str:
    if not filename or "." not in filename:
        return ""
    return filename.rsplit(".", 1)[-1].strip().lower()


def detect_mime_from_bytes(data: bytes, filename: str | None = None) -> str | None:
    """Sniff magic bytes to identify true file MIME type."""
    if not data:
        return None

    # 1. Images
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"GIF87a") or data.startswith(b"GIF89a"):
        return "image/gif"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith(b"\x00\x00\x01\x00"):
        return "image/x-icon"
    if data.startswith(b"BM"):
        return "image/bmp"
    if data.startswith(b"II*\x00") or data.startswith(b"MM\x00*"):
        return "image/tiff"

    # SVG check: text starting with XML declaration or <svg
    prefix = data[:1024].strip()
    if (
        prefix.startswith(b"<?xml")
        or prefix.startswith(b"<svg")
        or (b"<svg" in prefix and (b"http://www.w3.org/2000/svg" in prefix or b"<svg " in prefix))
    ):
        try:
            text = data.decode("utf-8", errors="ignore")
            # Must contain closing or tag with svg
            if re.search(r"<svg[\s>]", text, re.IGNORECASE):
                return "image/svg+xml"
        except Exception:
            pass

    # 2. Videos
    # ISO BMFF (mp4, mov, m4v, 3gp)
    if len(data) >= 12 and data[4:8] == b"ftyp":
        major_brand = data[8:12]
        if major_brand in (b"qt  ", b"moov"):
            return "video/quicktime"
        if major_brand in (b"M4V ", b"M4VH", b"M4VP"):
            return "video/x-m4v"
        if major_brand.startswith(b"3gp"):
            return "video/3gpp"
        return "video/mp4"

    # Matroska / WebM
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        # Check if contains webm doc type in first 64 bytes
        if b"webm" in data[:64]:
            return "video/webm"
        return "video/webm"

    # 3. Documents
    if data.startswith(b"%PDF-"):
        return "application/pdf"

    # OLE Compound File (legacy MS Office: doc, xls)
    if data.startswith(b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"):
        ext = extract_extension(filename)
        if ext == "xls":
            return "application/vnd.ms-excel"
        return "application/msword"

    # ZIP-based (docx, xlsx, or generic zip)
    if data.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                names = set(zf.namelist())
                if "word/document.xml" in names:
                    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                if "xl/workbook.xml" in names:
                    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        except Exception:
            pass
        return "application/zip"

    # Text-based formats: must be valid UTF-8 without NUL bytes
    if b"\x00" not in data:
        try:
            decoded = data.decode("utf-8")
        except UnicodeDecodeError:
            decoded = None

        if decoded is not None:
            ext = extract_extension(filename)
            if ext == "csv":
                return "text/csv"
            if ext == "txt":
                return "text/plain"
            if ext == "md":
                return "text/markdown"
            if ext == "json":
                import json
                try:
                    json.loads(decoded)
                    return "application/json"
                except Exception:
                    pass

    return None


def sanitize_svg(raw_bytes: bytes) -> bytes:
    """
    Sanitize SVG XML to prevent XSS, XXE, and script injection.
    Strips script, foreignObject, event handlers, and javascript: URIs.
    """
    text = raw_bytes.decode("utf-8", errors="replace")

    # Reject XXE attempts immediately
    if "<!ENTITY" in text.upper() or "<!DOCTYPE" in text.upper():
        raise MediaValidationError("SVG contains forbidden DOCTYPE or ENTITY definitions.")

    try:
        ET.register_namespace("", "http://www.w3.org/2000/svg")
        ET.register_namespace("xlink", "http://www.w3.org/1999/xlink")
        # Use a safe XML parser
        parser = ET.XMLParser()
        root = ET.fromstring(raw_bytes, parser=parser)
    except Exception as exc:
        raise MediaValidationError(f"Invalid SVG XML content: {exc}") from exc

    # Clean namespace prefixes for tag checks
    def clean_tag(t: str) -> str:
        return t.split("}")[-1] if "}" in t else t

    forbidden_tags = {"script", "foreignobject", "iframe", "object", "embed", "applet", "meta", "link"}
    forbidden_attr_prefixes = ("on",)  # onclick, onload, onerror, etc.

    def clean_element(element: ET.Element) -> None:
        # Strip forbidden attributes
        attrs_to_remove = []
        for attr, val in element.attrib.items():
            attr_name = clean_tag(attr).lower()
            val_str = str(val).strip().lower()
            if any(attr_name.startswith(prefix) for prefix in forbidden_attr_prefixes):
                attrs_to_remove.append(attr)
            elif (
                attr_name in ("href", "src", "xlink:href")
                and (val_str.startswith("javascript:") or val_str.startswith("data:text/html"))
            ):
                attrs_to_remove.append(attr)

        for attr in attrs_to_remove:
            del element.attrib[attr]

        # Filter child elements
        children_to_remove = []
        for child in list(element):
            child_tag = clean_tag(child.tag).lower()
            if child_tag in forbidden_tags:
                children_to_remove.append(child)
            else:
                clean_element(child)

        for child in children_to_remove:
            element.remove(child)

    root_tag = clean_tag(root.tag).lower()
    if root_tag != "svg":
        raise MediaValidationError("Root XML element is not <svg>.")

    clean_element(root)

    out = io.BytesIO()
    tree = ET.ElementTree(root)
    tree.write(out, encoding="utf-8", xml_declaration=True)
    return out.getvalue()


def validate_file(
    content: bytes,
    original_name: str,
) -> tuple[str, str, bytes]:
    """
    Validate uploaded file content, extension, and size limits.
    Returns: (cleaned_extension, mime_type, safe_content_bytes)
    """
    ext = extract_extension(original_name)
    if not ext:
        raise MediaValidationError("Uploaded file has no extension.")

    if ext not in ALLOWED_EXTENSIONS:
        allowed_list = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise MediaValidationError(
            f"File extension '.{ext}' is not allowed. Allowed extensions: {allowed_list}."
        )

    mime_type = detect_mime_from_bytes(content, original_name)
    if not mime_type:
        raise MediaValidationError(
            "File format could not be verified or is not supported. Please upload a valid media file."
        )

    # Check extension matches detected MIME type
    valid_exts = MIME_TO_EXTENSIONS.get(mime_type, [])
    if ext not in valid_exts:
        expected_exts = ", ".join(valid_exts)
        raise MediaValidationError(
            f"File extension '.{ext}' does not match the actual file content ({mime_type}). Expected: {expected_exts}."
        )

    # Size validations
    size_bytes = len(content)
    if ext in IMAGE_EXTENSIONS:
        max_bytes = settings.MEDIA_MAX_PHOTO_SIZE_KB * 1024
        if size_bytes > max_bytes:
            max_mb = settings.MEDIA_MAX_PHOTO_SIZE_KB / 1024
            curr_mb = size_bytes / (1024 * 1024)
            raise MediaValidationError(
                f"Image size exceeds maximum limit of {max_mb:.1f} MB (file size: {curr_mb:.1f} MB)."
            )
    elif ext in VIDEO_EXTENSIONS:
        max_bytes = settings.MEDIA_MAX_VIDEO_SIZE_KB * 1024
        if size_bytes > max_bytes:
            max_mb = settings.MEDIA_MAX_VIDEO_SIZE_KB / 1024
            curr_mb = size_bytes / (1024 * 1024)
            raise MediaValidationError(
                f"Video size exceeds maximum limit of {max_mb:.1f} MB (file size: {curr_mb:.1f} MB)."
            )
    elif ext in DOCUMENT_EXTENSIONS:
        max_bytes = settings.MEDIA_MAX_DOCUMENT_SIZE_KB * 1024
        if size_bytes > max_bytes:
            max_mb = settings.MEDIA_MAX_DOCUMENT_SIZE_KB / 1024
            curr_mb = size_bytes / (1024 * 1024)
            raise MediaValidationError(
                f"Document size exceeds maximum limit of {max_mb:.1f} MB (file size: {curr_mb:.1f} MB)."
            )

    safe_content = content
    if mime_type == "image/svg+xml":
        safe_content = sanitize_svg(content)

    return ext, mime_type, safe_content
