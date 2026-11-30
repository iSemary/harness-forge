import datetime
import hashlib
import hmac
import json
import logging
import urllib.parse
from datetime import UTC
from typing import Any
from xml.etree import ElementTree

import httpx
import jwt

from app.modules.cloud_connectors.providers.base import (
    BaseCloudConnectorAdapter,
    ConnectorAuthResult,
    ConnectorCapabilityDefinition,
    ConnectorStatusResult,
)

logger = logging.getLogger(__name__)


# ------------------------------------------------------------------------------
# AWS SigV4 Helper (Pure Python, zero boto3 dependency)
# ------------------------------------------------------------------------------

def _sign_aws_request(
    *,
    service: str,
    region: str,
    access_key: str,
    secret_key: str,
    session_token: str | None,
    method: str,
    endpoint: str,
    body: bytes,
    headers: dict[str, str],
) -> dict[str, str]:
    """Computes AWS Signature Version 4 Authorization headers."""
    now = datetime.datetime.now(UTC)
    amz_date = now.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = now.strftime("%Y%m%d")

    parsed_url = urllib.parse.urlparse(endpoint)
    host = parsed_url.netloc
    canonical_uri = parsed_url.path or "/"

    request_headers = {
        **headers,
        "host": host,
        "x-amz-date": amz_date,
    }
    if session_token:
        request_headers["x-amz-security-token"] = session_token

    payload_hash = hashlib.sha256(body).hexdigest()
    request_headers["x-amz-content-sha256"] = payload_hash

    canonical_headers_list = []
    signed_header_names = sorted(k.lower() for k in request_headers.keys())
    for k in signed_header_names:
        for orig_k, orig_v in request_headers.items():
            if orig_k.lower() == k:
                canonical_headers_list.append(f"{k}:{orig_v.strip()}\n")
                break
    canonical_headers = "".join(canonical_headers_list)
    signed_headers = ";".join(signed_header_names)

    canonical_request = f"{method}\n{canonical_uri}\n\n{canonical_headers}\n{signed_headers}\n{payload_hash}"

    credential_scope = f"{date_stamp}/{region}/{service}/aws4_request"
    req_hash = hashlib.sha256(canonical_request.encode("utf-8")).hexdigest()
    string_to_sign = f"AWS4-HMAC-SHA256\n{amz_date}\n{credential_scope}\n{req_hash}"

    def sign(key: bytes, msg: str) -> bytes:
        return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()

    k_date = sign(f"AWS4{secret_key}".encode(), date_stamp)
    k_region = sign(k_date, region)
    k_service = sign(k_region, service)
    k_signing = sign(k_service, "aws4_request")

    signature = hmac.new(k_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    auth_header = (
        f"AWS4-HMAC-SHA256 Credential={access_key}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    request_headers["Authorization"] = auth_header
    return request_headers


class AWSConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "aws"
    name = "Amazon Web Services"
    authentication_type = "credentials"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="aws.s3_read",
            title="Read S3 Objects",
            description="Download, stream, and inspect Amazon S3 objects and buckets",
            required_scopes=["s3:GetObject", "s3:ListBucket"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="aws.s3_write",
            title="Write S3 Objects",
            description="Upload and delete files inside designated Amazon S3 buckets",
            required_scopes=["s3:PutObject"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="aws.cloudwatch_logs",
            title="CloudWatch Logs",
            description="Query CloudWatch log groups, streams, and operational metrics",
            required_scopes=["logs:FilterLogEvents"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="aws.lambda_invoke",
            title="Invoke Lambda Functions",
            description="Trigger AWS Lambda serverless function executions",
            required_scopes=["lambda:InvokeFunction"],
            risk_level="write",
            requires_approval=True,
        ),
    ]

    def is_configured(self) -> bool:
        return True  # Manual credentials provided per connection

    async def validate_credentials(self, credentials: dict[str, Any]) -> ConnectorAuthResult:
        access_key = credentials.get("access_key_id", "").strip()
        secret_key = credentials.get("secret_access_key", "").strip()
        region = credentials.get("region", "us-east-1").strip()
        session_token = credentials.get("session_token", "").strip() or None

        if not access_key or not secret_key:
            raise ValueError("Both 'access_key_id' and 'secret_access_key' are required.")

        endpoint = f"https://sts.{region}.amazonaws.com/" if region != "us-east-1" else "https://sts.amazonaws.com/"
        body = b"Action=GetCallerIdentity&Version=2011-06-15"
        base_headers = {
            "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
        }

        signed_headers = _sign_aws_request(
            service="sts",
            region=region,
            access_key=access_key,
            secret_key=secret_key,
            session_token=session_token,
            method="POST",
            endpoint=endpoint,
            body=body,
            headers=base_headers,
        )

        async with httpx.AsyncClient(timeout=10.0) as client:
            try:
                res = await client.post(endpoint, headers=signed_headers, content=body)
            except Exception as e:
                raise ValueError(f"Unable to connect to AWS STS: {e}") from e

            if res.status_code != 200:
                # Parse AWS XML error message if possible
                err_msg = "Invalid AWS credentials or signature."
                try:
                    root = ElementTree.fromstring(res.text)
                    msg_elem = root.find(".//Message")
                    if msg_elem is not None and msg_elem.text:
                        err_msg = msg_elem.text
                except Exception:
                    pass
                raise ValueError(f"AWS credential validation failed: {err_msg}")

            account_id: str | None = None
            arn: str | None = None
            user_id: str | None = None
            try:
                root = ElementTree.fromstring(res.text)
                ns = "{https://sts.amazonaws.com/doc/2011-06-15/}"
                acc = root.find(f".//{ns}Account") or root.find(".//Account")
                if acc is not None:
                    account_id = acc.text
                a = root.find(f".//{ns}Arn") or root.find(".//Arn")
                if a is not None:
                    arn = a.text
                u = root.find(f".//{ns}UserId") or root.find(".//UserId")
                if u is not None:
                    user_id = u.text
            except Exception:
                pass

            display_name = f"AWS ({account_id or 'Account'})"
            metadata = {
                "account_id": account_id,
                "arn": arn,
                "user_id": user_id,
                "region": region,
            }

            return ConnectorAuthResult(
                credentials={
                    "access_key_id": access_key,
                    "secret_access_key": secret_key,
                    "region": region,
                    "session_token": session_token,
                },
                scopes=["sts:GetCallerIdentity"],
                metadata=metadata,
                suggested_display_name=display_name,
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        try:
            res = await self.validate_credentials(credentials)
            return ConnectorStatusResult(status="connected", metadata=res.metadata)
        except Exception as e:
            return ConnectorStatusResult(status="error", error_message=str(e), metadata=metadata)


class GCPConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "gcp"
    name = "Google Cloud Platform"
    authentication_type = "credentials"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="gcp.vertex_ai",
            title="Vertex AI",
            description="Access Vertex AI foundation models, predictions, and embeddings",
            required_scopes=["https://www.googleapis.com/auth/cloud-platform"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="gcp.cloud_storage",
            title="Google Cloud Storage",
            description="Read and write objects to Google Cloud Storage buckets",
            required_scopes=["https://www.googleapis.com/auth/devstorage.read_write"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="gcp.bigquery",
            title="BigQuery Datasets",
            description="Execute analytical queries against BigQuery datasets",
            required_scopes=["https://www.googleapis.com/auth/bigquery"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="gcp.cloud_run",
            title="Cloud Run Deployments",
            description="Inspect, invoke, and trigger Cloud Run container services",
            required_scopes=["https://www.googleapis.com/auth/cloud-platform"],
            risk_level="write",
            requires_approval=True,
        ),
    ]

    def is_configured(self) -> bool:
        return True

    async def validate_credentials(self, credentials: dict[str, Any]) -> ConnectorAuthResult:
        raw_json = credentials.get("service_account_json", "")
        if isinstance(raw_json, dict):
            sa_data = raw_json
        elif isinstance(raw_json, str) and raw_json.strip():
            try:
                sa_data = json.loads(raw_json)
            except Exception as e:
                raise ValueError(f"Service account content is not valid JSON: {e}") from e
        else:
            raise ValueError("Service account JSON key is required.")

        client_email = sa_data.get("client_email")
        private_key = sa_data.get("private_key")
        token_uri = sa_data.get("token_uri") or "https://oauth2.googleapis.com/token"
        project_id = credentials.get("project_id") or sa_data.get("project_id") or "gcp-project"

        if not client_email or not private_key:
            raise ValueError("Service account JSON must contain 'client_email' and 'private_key'.")

        now = datetime.datetime.now(UTC)
        payload = {
            "iss": client_email,
            "sub": client_email,
            "aud": token_uri,
            "iat": int(now.timestamp()),
            "exp": int((now + datetime.timedelta(minutes=10)).timestamp()),
            "scope": "https://www.googleapis.com/auth/cloud-platform",
        }

        try:
            signed_jwt = jwt.encode(payload, private_key, algorithm="RS256")
        except Exception as e:
            raise ValueError(f"Failed to sign assertion with service account private key: {e}") from e

        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                token_uri,
                data={
                    "grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer",
                    "assertion": signed_jwt,
                },
            )
            if token_res.status_code != 200:
                raise ValueError(f"GCP service account validation failed: {token_res.text}")

            token_data = token_res.json()
            expires_in = token_data.get("expires_in")
            expires_at = (
                datetime.datetime.now(UTC) + datetime.timedelta(seconds=expires_in)
                if expires_in
                else None
            )

            metadata = {
                "client_email": client_email,
                "project_id": project_id,
                "private_key_id": sa_data.get("private_key_id"),
                "client_id": sa_data.get("client_id"),
            }

            return ConnectorAuthResult(
                credentials={
                    "service_account_json": sa_data,
                    "project_id": project_id,
                },
                scopes=["https://www.googleapis.com/auth/cloud-platform"],
                expires_at=expires_at,
                metadata=metadata,
                suggested_display_name=f"GCP ({project_id})",
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        try:
            res = await self.validate_credentials(credentials)
            return ConnectorStatusResult(status="connected", metadata=res.metadata, expires_at=res.expires_at)
        except Exception as e:
            return ConnectorStatusResult(status="error", error_message=str(e), metadata=metadata)


class AzureConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "azure"
    name = "Microsoft Azure"
    authentication_type = "credentials"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="azure.resource_groups",
            title="Resource Groups",
            description="Inspect Azure Resource Groups, tags, and subscriptions",
            required_scopes=["https://management.azure.com/.default"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="azure.storage_blobs",
            title="Azure Blob Storage",
            description="Manage containers and read/write storage blobs",
            required_scopes=["https://storage.azure.com/.default"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="azure.openai_service",
            title="Azure OpenAI",
            description="Send completions and embedding requests to Azure OpenAI deployments",
            required_scopes=["https://cognitiveservices.azure.com/.default"],
            risk_level="read",
        ),
    ]

    def is_configured(self) -> bool:
        return True

    async def validate_credentials(self, credentials: dict[str, Any]) -> ConnectorAuthResult:
        tenant_id = credentials.get("tenant_id", "").strip()
        client_id = credentials.get("client_id", "").strip()
        client_secret = credentials.get("client_secret", "").strip()
        subscription_id = credentials.get("subscription_id", "").strip() or None

        if not tenant_id or not client_id or not client_secret:
            raise ValueError("'tenant_id', 'client_id', and 'client_secret' are required for Azure.")

        token_url = f"https://login.microsoftonline.com/{tenant_id}/oauth2/v2.0/token"
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                token_url,
                data={
                    "grant_type": "client_credentials",
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "scope": "https://management.azure.com/.default",
                },
            )
            if token_res.status_code != 200:
                err_text = token_res.text
                try:
                    err_json = token_res.json()
                    err_text = err_json.get("error_description") or err_text
                except Exception:
                    pass
                raise ValueError(f"Azure authentication failed: {err_text}")

            token_data = token_res.json()
            expires_in = token_data.get("expires_in")
            expires_at = (
                datetime.datetime.now(UTC) + datetime.timedelta(seconds=expires_in)
                if expires_in
                else None
            )

            metadata = {
                "tenant_id": tenant_id,
                "client_id": client_id,
                "subscription_id": subscription_id,
            }

            short_tid = tenant_id[:8] if len(tenant_id) >= 8 else tenant_id
            return ConnectorAuthResult(
                credentials={
                    "tenant_id": tenant_id,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "subscription_id": subscription_id,
                },
                scopes=["https://management.azure.com/.default"],
                expires_at=expires_at,
                metadata=metadata,
                suggested_display_name=f"Azure ({short_tid}...)",
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        try:
            res = await self.validate_credentials(credentials)
            return ConnectorStatusResult(status="connected", metadata=res.metadata, expires_at=res.expires_at)
        except Exception as e:
            return ConnectorStatusResult(status="error", error_message=str(e), metadata=metadata)
