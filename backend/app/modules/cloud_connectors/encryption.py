import base64
import json
import os
import uuid
from typing import Any

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from app.core.config import settings


class EncryptionConfigurationError(RuntimeError):
    """Raised when encryption key configuration is missing, invalid, or unable to decrypt."""
    pass


class DecryptionError(RuntimeError):
    """Raised when ciphertext cannot be decrypted or AAD validation fails."""
    pass


class EncryptedCredentialsService:
    """
    Dedicated cryptographic service providing authenticated AES-256-GCM encryption,
    tenant-isolated Additional Authenticated Data (AAD) binding, and key rotation.
    """

    @classmethod
    def _parse_key_bytes(cls, raw: str) -> bytes:
        raw = raw.strip()
        # If formatted as hex (64 hex characters = 32 bytes)
        if len(raw) == 64:
            try:
                k = bytes.fromhex(raw)
                if len(k) == 32:
                    return k
            except ValueError:
                pass
        # If formatted as base64
        try:
            k = base64.b64decode(raw)
            if len(k) == 32:
                return k
        except Exception:
            pass

        # Raw string of exactly 32 bytes
        encoded = raw.encode("utf-8")
        if len(encoded) == 32:
            return encoded

        raise EncryptionConfigurationError(
            f"Encryption key must be exactly 32 bytes (64 hex characters or 44 base64 chars). Got length {len(raw)}."
        )

    @classmethod
    def _load_keys(cls) -> tuple[str, bytes, dict[str, bytes]]:
        primary_raw = settings.CONNECTOR_ENCRYPTION_KEY or ""
        if not primary_raw:
            raise EncryptionConfigurationError(
                "CONNECTOR_ENCRYPTION_KEY environment variable is not configured. "
                "Encryption service is in strict fail-closed mode."
            )

        if ":" in primary_raw:
            primary_kid, key_body = primary_raw.split(":", 1)
        else:
            primary_kid, key_body = "primary", primary_raw

        primary_bytes = cls._parse_key_bytes(key_body)
        key_ring: dict[str, bytes] = {primary_kid: primary_bytes}

        prev_raw = settings.CONNECTOR_ENCRYPTION_PREVIOUS_KEYS or ""
        if prev_raw:
            for item in prev_raw.split(","):
                item = item.strip()
                if not item:
                    continue
                if ":" in item:
                    kid, body = item.split(":", 1)
                else:
                    kid, body = f"prev_{len(key_ring)}", item
                try:
                    key_ring[kid] = cls._parse_key_bytes(body)
                except Exception:
                    pass

        return primary_kid, primary_bytes, key_ring

    @classmethod
    def _build_aad(
        cls,
        tenant_id: uuid.UUID | str,
        provider: str,
        connection_id: uuid.UUID | str,
    ) -> bytes:
        """
        Generates deterministic Additional Authenticated Data (AAD) binding ciphertext
        strictly to tenant_id, provider name, and connection_id.
        """
        return f"hf:connector:v1:{str(tenant_id).lower()}:{provider.lower()}:{str(connection_id).lower()}".encode()

    @classmethod
    def encrypt_credentials(
        cls,
        data: dict[str, Any],
        *,
        tenant_id: uuid.UUID | str,
        provider: str,
        connection_id: uuid.UUID | str,
    ) -> tuple[str, str]:
        """
        Encrypts credential dictionary with AES-256-GCM.
        Returns a tuple of (serialized_envelope_json, key_version).
        """
        primary_kid, primary_bytes, _ = cls._load_keys()
        aesgcm = AESGCM(primary_bytes)
        nonce = os.urandom(12)  # Standard 96-bit nonce for AES-GCM
        aad = cls._build_aad(tenant_id, provider, connection_id)
        plaintext = json.dumps(data, separators=(",", ":"), ensure_ascii=False).encode("utf-8")

        ciphertext = aesgcm.encrypt(nonce, plaintext, aad)

        envelope = {
            "version": "1",
            "kid": primary_kid,
            "nonce": base64.b64encode(nonce).decode("ascii"),
            "ciphertext": base64.b64encode(ciphertext).decode("ascii"),
        }
        return json.dumps(envelope, separators=(",", ":")), primary_kid

    @classmethod
    def decrypt_credentials(
        cls,
        envelope_json: str,
        *,
        tenant_id: uuid.UUID | str,
        provider: str,
        connection_id: uuid.UUID | str,
    ) -> dict[str, Any]:
        """
        Decrypts an AES-256-GCM envelope and verifies AAD against tenant_id, provider, and connection_id.
        """
        if not envelope_json or not envelope_json.strip():
            return {}

        _, _, key_ring = cls._load_keys()

        try:
            envelope = json.loads(envelope_json)
            kid = envelope.get("kid", "primary")
            nonce = base64.b64decode(envelope["nonce"])
            ciphertext = base64.b64decode(envelope["ciphertext"])
        except Exception as e:
            raise DecryptionError(f"Malformed encryption envelope: {e}") from e

        key_bytes = key_ring.get(kid)
        if not key_bytes:
            # Fallback to try all available keys in keyring
            for candidate_key in key_ring.values():
                try:
                    aesgcm = AESGCM(candidate_key)
                    aad = cls._build_aad(tenant_id, provider, connection_id)
                    decrypted = aesgcm.decrypt(nonce, ciphertext, aad)
                    return json.loads(decrypted.decode("utf-8"))
                except Exception:
                    continue
            raise DecryptionError(f"Key id '{kid}' not present in active or previous key ring")

        try:
            aesgcm = AESGCM(key_bytes)
            aad = cls._build_aad(tenant_id, provider, connection_id)
            decrypted = aesgcm.decrypt(nonce, ciphertext, aad)
            return json.loads(decrypted.decode("utf-8"))
        except Exception as e:
            raise DecryptionError(
                f"Failed to decrypt credentials. AAD verification or tag validation failed: {e}"
            ) from e

    @classmethod
    def rotate_credentials(
        cls,
        envelope_json: str,
        *,
        tenant_id: uuid.UUID | str,
        provider: str,
        connection_id: uuid.UUID | str,
    ) -> tuple[str, str]:
        """
        Decrypts credentials with existing key and re-encrypts with the current primary key.
        """
        decrypted = cls.decrypt_credentials(
            envelope_json,
            tenant_id=tenant_id,
            provider=provider,
            connection_id=connection_id,
        )
        return cls.encrypt_credentials(
            decrypted,
            tenant_id=tenant_id,
            provider=provider,
            connection_id=connection_id,
        )
