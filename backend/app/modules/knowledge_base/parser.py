import csv
import io
import json
import re
from dataclasses import dataclass
from pathlib import Path


@dataclass
class ParsedSection:
    text: str
    page: int | None = None
    section: str | None = None


class DocumentParser:
    """
    Structure-aware document parser extracting text with page and section metadata.
    Supports PDF (PyMuPDF), DOCX (python-docx), Markdown, Plain Text, CSV, and JSON.
    """

    @classmethod
    def parse_bytes(cls, data: bytes, extension: str, file_name: str) -> list[ParsedSection]:
        ext = extension.lower().strip(".").strip()
        if ext == "pdf":
            return cls._parse_pdf(data)
        elif ext == "docx":
            return cls._parse_docx(data)
        elif ext in ("md", "markdown"):
            return cls._parse_markdown(data)
        elif ext == "csv":
            return cls._parse_csv(data)
        elif ext == "json":
            return cls._parse_json(data)
        else:
            return cls._parse_plain_text(data)

    @classmethod
    def parse_file(cls, file_path: Path | str, original_name: str) -> list[ParsedSection]:
        path = Path(file_path)
        data = path.read_bytes()
        ext = original_name.rsplit(".", 1)[-1] if "." in original_name else path.suffix
        return cls.parse_bytes(data, ext, original_name)

    @classmethod
    def _parse_pdf(cls, data: bytes) -> list[ParsedSection]:
        import fitz  # PyMuPDF

        sections: list[ParsedSection] = []
        doc = fitz.open(stream=data, filetype="pdf")
        try:
            for page_idx in range(len(doc)):
                page = doc[page_idx]
                text = page.get_text("text").strip()
                if not text:
                    continue

                # Detect potential top heading in page
                lines = [line.strip() for line in text.split("\n") if line.strip()]
                first_line = lines[0] if lines else None
                section_title = first_line[:120] if first_line and len(first_line) < 120 else None

                sections.append(
                    ParsedSection(
                        text=text,
                        page=page_idx + 1,
                        section=section_title,
                    )
                )
        finally:
            doc.close()

        return sections

    @classmethod
    def _parse_docx(cls, data: bytes) -> list[ParsedSection]:
        import docx

        doc = docx.Document(io.BytesIO(data))
        sections: list[ParsedSection] = []
        current_section = "Introduction"
        current_paras: list[str] = []

        for p in doc.paragraphs:
            text = p.text.strip()
            if not text:
                continue

            style_name = (p.style.name or "").lower() if p.style else ""
            if "heading" in style_name:
                if current_paras:
                    sections.append(
                        ParsedSection(
                            text="\n\n".join(current_paras),
                            page=1,
                            section=current_section,
                        )
                    )
                    current_paras = []
                current_section = text[:120]
            else:
                current_paras.append(text)

        if current_paras:
            sections.append(
                ParsedSection(
                    text="\n\n".join(current_paras),
                    page=1,
                    section=current_section,
                )
            )

        return sections

    @classmethod
    def _parse_markdown(cls, data: bytes) -> list[ParsedSection]:
        text = data.decode("utf-8", errors="replace")
        lines = text.split("\n")

        sections: list[ParsedSection] = []
        current_section = "Overview"
        current_lines: list[str] = []

        for line in lines:
            trimmed = line.strip()
            if re.match(r"^#{1,4}\s+", trimmed):
                if current_lines:
                    chunk_text = "\n".join(current_lines).strip()
                    if chunk_text:
                        sections.append(
                            ParsedSection(
                                text=chunk_text,
                                page=1,
                                section=current_section,
                            )
                        )
                    current_lines = []
                current_section = re.sub(r"^#{1,4}\s+", "", trimmed)[:120]
            else:
                current_lines.append(line)

        if current_lines:
            chunk_text = "\n".join(current_lines).strip()
            if chunk_text:
                sections.append(
                    ParsedSection(
                        text=chunk_text,
                        page=1,
                        section=current_section,
                    )
                )

        return sections

    @classmethod
    def _parse_csv(cls, data: bytes) -> list[ParsedSection]:
        text = data.decode("utf-8", errors="replace")
        reader = csv.reader(io.StringIO(text))
        rows = list(reader)
        if not rows:
            return []

        header = rows[0]
        sections: list[ParsedSection] = []
        batch: list[str] = []
        batch_size = 25  # Group rows into readable units

        for idx, row in enumerate(rows[1:], start=1):
            row_items = [f"{col}: {val}" for col, val in zip(header, row, strict=False) if val.strip()]
            batch.append(f"Row {idx}: " + ", ".join(row_items))
            if len(batch) >= batch_size:
                sections.append(
                    ParsedSection(
                        text="\n".join(batch),
                        page=1,
                        section=f"Rows {idx - len(batch) + 1}-{idx}",
                    )
                )
                batch = []

        if batch:
            sections.append(
                ParsedSection(
                    text="\n".join(batch),
                    page=1,
                    section=f"Rows {len(rows) - len(batch)}-{len(rows) - 1}",
                )
            )

        return sections

    @classmethod
    def _parse_json(cls, data: bytes) -> list[ParsedSection]:
        text = data.decode("utf-8", errors="replace")
        try:
            parsed = json.loads(text)
        except Exception:
            return cls._parse_plain_text(data)

        sections: list[ParsedSection] = []
        if isinstance(parsed, list):
            batch_size = 10
            for i in range(0, len(parsed), batch_size):
                sub = parsed[i : i + batch_size]
                sections.append(
                    ParsedSection(
                        text=json.dumps(sub, indent=2, ensure_ascii=False),
                        page=1,
                        section=f"Items {i + 1}-{min(i + batch_size, len(parsed))}",
                    )
                )
        elif isinstance(parsed, dict):
            for key, val in parsed.items():
                sections.append(
                    ParsedSection(
                        text=f"{key}:\n" + json.dumps(val, indent=2, ensure_ascii=False),
                        page=1,
                        section=str(key)[:120],
                    )
                )
        else:
            sections.append(ParsedSection(text=json.dumps(parsed, indent=2), page=1, section="Data"))

        return sections

    @classmethod
    def _parse_plain_text(cls, data: bytes) -> list[ParsedSection]:
        text = data.decode("utf-8", errors="replace").strip()
        if not text:
            return []
        return [ParsedSection(text=text, page=1, section=None)]
