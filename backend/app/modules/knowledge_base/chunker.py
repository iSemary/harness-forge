import re
from dataclasses import dataclass
from typing import Any

import tiktoken

from app.modules.knowledge_base.parser import ParsedSection


@dataclass
class ChunkItem:
    chunk_index: int
    content: str
    token_count: int
    metadata: dict[str, Any]


class StructureAwareChunker:
    """
    Splits document sections recursively (paragraphs -> sentences -> words)
    targeting `chunk_size` tokens with `chunk_overlap` tokens using tiktoken.
    """

    def __init__(
        self,
        chunk_size: int = 600,
        chunk_overlap: int = 80,
        encoding_name: str = "cl100k_base",
    ):
        self.chunk_size = max(50, chunk_size)
        self.chunk_overlap = max(0, min(chunk_overlap, self.chunk_size // 2))
        try:
            self.tokenizer = tiktoken.get_encoding(encoding_name)
        except Exception:
            self.tokenizer = tiktoken.get_encoding("cl100k_base")

    def count_tokens(self, text: str) -> int:
        return len(self.tokenizer.encode(text, disallowed_special=()))

    def chunk_sections(
        self,
        sections: list[ParsedSection],
        file_name: str,
        checksum_sha256: str,
    ) -> list[ChunkItem]:
        chunks: list[ChunkItem] = []
        chunk_idx = 0

        for sec in sections:
            if not sec.text.strip():
                continue

            sec_tokens = self.count_tokens(sec.text)
            if sec_tokens <= self.chunk_size:
                meta = {
                    "file_name": file_name,
                    "checksum_sha256": checksum_sha256,
                    "page": sec.page,
                    "section": sec.section,
                }
                chunks.append(
                    ChunkItem(
                        chunk_index=chunk_idx,
                        content=sec.text.strip(),
                        token_count=sec_tokens,
                        metadata=meta,
                    )
                )
                chunk_idx += 1
                continue

            # Need to split section recursively: paragraphs first
            paragraphs = [p.strip() for p in sec.text.split("\n\n") if p.strip()]
            current_chunk_paras: list[str] = []
            current_tokens = 0

            for para in paragraphs:
                para_tokens = self.count_tokens(para)

                if current_tokens + para_tokens <= self.chunk_size:
                    current_chunk_paras.append(para)
                    current_tokens += para_tokens
                else:
                    if current_chunk_paras:
                        text_content = "\n\n".join(current_chunk_paras).strip()
                        meta = {
                            "file_name": file_name,
                            "checksum_sha256": checksum_sha256,
                            "page": sec.page,
                            "section": sec.section,
                        }
                        chunks.append(
                            ChunkItem(
                                chunk_index=chunk_idx,
                                content=text_content,
                                token_count=self.count_tokens(text_content),
                                metadata=meta,
                            )
                        )
                        chunk_idx += 1

                        # Compute overlap from end of previous chunk
                        if self.chunk_overlap > 0:
                            overlap_tokens = 0
                            overlap_paras: list[str] = []
                            for p in reversed(current_chunk_paras):
                                pt = self.count_tokens(p)
                                if overlap_tokens + pt <= self.chunk_overlap:
                                    overlap_paras.insert(0, p)
                                    overlap_tokens += pt
                                else:
                                    break
                            current_chunk_paras = overlap_paras
                            current_tokens = overlap_tokens
                        else:
                            current_chunk_paras = []
                            current_tokens = 0

                    # If single paragraph is larger than chunk_size, split by sentences
                    if para_tokens > self.chunk_size:
                        sub_chunks = self._split_large_paragraph(
                            para,
                            sec,
                            file_name,
                            checksum_sha256,
                            start_index=chunk_idx,
                        )
                        for sc in sub_chunks:
                            chunks.append(sc)
                            chunk_idx += 1
                        current_chunk_paras = []
                        current_tokens = 0
                    else:
                        current_chunk_paras.append(para)
                        current_tokens += para_tokens

            if current_chunk_paras:
                text_content = "\n\n".join(current_chunk_paras).strip()
                meta = {
                    "file_name": file_name,
                    "checksum_sha256": checksum_sha256,
                    "page": sec.page,
                    "section": sec.section,
                }
                chunks.append(
                    ChunkItem(
                        chunk_index=chunk_idx,
                        content=text_content,
                        token_count=self.count_tokens(text_content),
                        metadata=meta,
                    )
                )
                chunk_idx += 1

        return chunks

    def _split_large_paragraph(
        self,
        para: str,
        sec: ParsedSection,
        file_name: str,
        checksum_sha256: str,
        start_index: int,
    ) -> list[ChunkItem]:
        # Split by sentence boundaries (. ! ? \n)
        sentences = re.split(r"(?<=[.!?\n])\s+", para)
        chunks: list[ChunkItem] = []
        current_sentences: list[str] = []
        current_tokens = 0
        idx = start_index

        for sent in sentences:
            st = self.count_tokens(sent)
            if current_tokens + st <= self.chunk_size:
                current_sentences.append(sent)
                current_tokens += st
            else:
                if current_sentences:
                    content = " ".join(current_sentences).strip()
                    meta = {
                        "file_name": file_name,
                        "checksum_sha256": checksum_sha256,
                        "page": sec.page,
                        "section": sec.section,
                    }
                    chunks.append(
                        ChunkItem(
                            chunk_index=idx,
                            content=content,
                            token_count=self.count_tokens(content),
                            metadata=meta,
                        )
                    )
                    idx += 1
                    current_sentences = []
                    current_tokens = 0

                # If sentence itself is bigger than chunk_size, split by tokens
                if st > self.chunk_size:
                    tokens = self.tokenizer.encode(sent, disallowed_special=())
                    step = self.chunk_size - self.chunk_overlap
                    for start in range(0, len(tokens), step):
                        sub_toks = tokens[start : start + self.chunk_size]
                        content = self.tokenizer.decode(sub_toks).strip()
                        if content:
                            meta = {
                                "file_name": file_name,
                                "checksum_sha256": checksum_sha256,
                                "page": sec.page,
                                "section": sec.section,
                            }
                            chunks.append(
                                ChunkItem(
                                    chunk_index=idx,
                                    content=content,
                                    token_count=len(sub_toks),
                                    metadata=meta,
                                )
                            )
                            idx += 1
                else:
                    current_sentences.append(sent)
                    current_tokens += st

        if current_sentences:
            content = " ".join(current_sentences).strip()
            meta = {
                "file_name": file_name,
                "checksum_sha256": checksum_sha256,
                "page": sec.page,
                "section": sec.section,
            }
            chunks.append(
                ChunkItem(
                    chunk_index=idx,
                    content=content,
                    token_count=self.count_tokens(content),
                    metadata=meta,
                )
            )

        return chunks
