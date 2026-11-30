import logging
import urllib.parse
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx

from app.core.config import settings
from app.modules.cloud_connectors.providers.base import (
    BaseCloudConnectorAdapter,
    ConnectorAuthResult,
    ConnectorCapabilityDefinition,
    ConnectorStatusResult,
)

logger = logging.getLogger(__name__)


class GitHubConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "github"
    name = "GitHub"
    authentication_type = "oauth2"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="github.list_repos",
            title="List Repositories",
            description="Enumerate repositories accessible to the authorized user or organization",
            required_scopes=["read:user", "repo"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="github.read_files",
            title="Read Repository Files",
            description="Inspect code, branches, and commit histories",
            required_scopes=["repo"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="github.manage_issues",
            title="Manage Issues",
            description="Create, read, and comment on repository issues",
            required_scopes=["repo"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="github.manage_pull_requests",
            title="Manage Pull Requests",
            description="Create, review, and comment on pull requests",
            required_scopes=["repo"],
            risk_level="write",
            requires_approval=True,
        ),
    ]

    def _get_client_id(self) -> str:
        return settings.CONNECTOR_GITHUB_CLIENT_ID or settings.GITHUB_CLIENT_ID or ""

    def _get_client_secret(self) -> str:
        return settings.CONNECTOR_GITHUB_CLIENT_SECRET or settings.GITHUB_CLIENT_SECRET or ""

    def is_configured(self) -> bool:
        return bool(self._get_client_id() and self._get_client_secret())

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        if not self.is_configured():
            raise ValueError(
                "GitHub connector OAuth credentials (CONNECTOR_GITHUB_CLIENT_ID/SECRET) are not configured."
            )

        scope_str = " ".join(scopes or ["read:user", "repo"])
        params = {
            "client_id": self._get_client_id(),
            "redirect_uri": redirect_uri,
            "scope": scope_str,
            "state": state,
        }
        return f"https://github.com/login/oauth/authorize?{urllib.parse.urlencode(params)}"

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                "https://github.com/login/oauth/access_token",
                data={
                    "client_id": self._get_client_id(),
                    "client_secret": self._get_client_secret(),
                    "code": code,
                    "redirect_uri": redirect_uri,
                },
                headers={"Accept": "application/json"},
            )
            if token_res.status_code != 200:
                raise ValueError(f"GitHub token exchange failed: {token_res.text}")

            token_data = token_res.json()
            access_token = token_data.get("access_token")
            if not access_token:
                raise ValueError(token_data.get("error_description", "GitHub did not return an access token."))

            # Inspect user profile & granted scopes header
            user_res = await client.get(
                "https://api.github.com/user",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github.v3+json",
                    "User-Agent": "HarnessForge-Connector/1.0",
                },
            )
            user_data = user_res.json() if user_res.status_code == 200 else {}
            raw_scopes = user_res.headers.get("x-oauth-scopes", "")
            granted_scopes = [s.strip() for s in raw_scopes.split(",") if s.strip()] or ["read:user", "repo"]

            account_login = user_data.get("login") or "GitHub Account"
            display_name = f"GitHub ({account_login})"

            return ConnectorAuthResult(
                credentials={
                    "access_token": access_token,
                    "token_type": token_data.get("token_type", "bearer"),
                },
                scopes=granted_scopes,
                metadata={
                    "login": user_data.get("login"),
                    "name": user_data.get("name"),
                    "avatar_url": user_data.get("avatar_url"),
                    "github_id": user_data.get("id"),
                    "html_url": user_data.get("html_url"),
                },
                suggested_display_name=display_name,
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        token = credentials.get("access_token")
        if not token:
            return ConnectorStatusResult(status="not_connected", error_message="No access token stored.")

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                "https://api.github.com/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "Accept": "application/vnd.github.v3+json",
                    "User-Agent": "HarnessForge-Connector/1.0",
                },
            )
            if res.status_code == 200:
                user_info = res.json()
                meta = {**metadata, "login": user_info.get("login"), "avatar_url": user_info.get("avatar_url")}
                return ConnectorStatusResult(status="connected", metadata=meta)
            elif res.status_code in (401, 403):
                return ConnectorStatusResult(status="expired", error_message="GitHub token was revoked or expired.")
            else:
                return ConnectorStatusResult(
                    status="error", error_message=f"GitHub API error (HTTP {res.status_code})."
                )


class GitLabConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "gitlab"
    name = "GitLab"
    authentication_type = "oauth2"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="gitlab.list_projects",
            title="List Projects",
            description="List GitLab projects and repositories accessible to the token",
            required_scopes=["read_api"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="gitlab.read_repository",
            title="Read Repository",
            description="Read files, branches, commits, and project wikis",
            required_scopes=["read_api", "read_repository"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="gitlab.manage_issues",
            title="Manage Issues",
            description="Create, comment, and resolve project issues",
            required_scopes=["api"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="gitlab.manage_merge_requests",
            title="Manage Merge Requests",
            description="Create, review, and comment on merge requests",
            required_scopes=["api"],
            risk_level="write",
            requires_approval=True,
        ),
    ]

    def _get_base_url(self) -> str:
        return (settings.CONNECTOR_GITLAB_BASE_URL or "https://gitlab.com").rstrip("/")

    def is_configured(self) -> bool:
        return bool(settings.CONNECTOR_GITLAB_CLIENT_ID and settings.CONNECTOR_GITLAB_CLIENT_SECRET)

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        if not self.is_configured():
            raise ValueError("GitLab OAuth credentials (CONNECTOR_GITLAB_CLIENT_ID/SECRET) are not configured.")

        scope_str = " ".join(scopes or ["read_user", "read_api"])
        params = {
            "client_id": settings.CONNECTOR_GITLAB_CLIENT_ID,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "state": state,
            "scope": scope_str,
        }
        if code_challenge:
            params["code_challenge"] = code_challenge
            params["code_challenge_method"] = "S256"

        return f"{self._get_base_url()}/oauth/authorize?{urllib.parse.urlencode(params)}"

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        base = self._get_base_url()
        async with httpx.AsyncClient(timeout=15.0) as client:
            payload = {
                "client_id": settings.CONNECTOR_GITLAB_CLIENT_ID,
                "client_secret": settings.CONNECTOR_GITLAB_CLIENT_SECRET,
                "code": code,
                "grant_type": "authorization_code",
                "redirect_uri": redirect_uri,
            }
            if code_verifier:
                payload["code_verifier"] = code_verifier

            token_res = await client.post(f"{base}/oauth/token", data=payload)
            if token_res.status_code != 200:
                raise ValueError(f"GitLab token exchange failed: {token_res.text}")

            token_data = token_res.json()
            access_token = token_data.get("access_token")
            refresh_token = token_data.get("refresh_token")
            expires_in = token_data.get("expires_in")
            expires_at = datetime.now(UTC) + timedelta(seconds=expires_in) if expires_in else None

            # User profile check
            user_res = await client.get(
                f"{base}/api/v4/user",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_data = user_res.json() if user_res.status_code == 200 else {}
            username = user_data.get("username") or "GitLab Account"

            raw_scope = token_data.get("scope", "read_user read_api")
            scopes = raw_scope.split() if isinstance(raw_scope, str) else ["read_user", "read_api"]

            return ConnectorAuthResult(
                credentials={
                    "access_token": access_token,
                    "refresh_token": refresh_token,
                    "token_type": token_data.get("token_type", "bearer"),
                },
                scopes=scopes,
                expires_at=expires_at,
                metadata={
                    "username": user_data.get("username"),
                    "name": user_data.get("name"),
                    "gitlab_id": user_data.get("id"),
                    "web_url": user_data.get("web_url"),
                },
                suggested_display_name=f"GitLab (@{username})",
            )

    async def refresh_token(self, credentials: dict[str, Any]) -> ConnectorAuthResult | None:
        refresh_token = credentials.get("refresh_token")
        if not refresh_token:
            return None

        base = self._get_base_url()
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                f"{base}/oauth/token",
                data={
                    "client_id": settings.CONNECTOR_GITLAB_CLIENT_ID,
                    "client_secret": settings.CONNECTOR_GITLAB_CLIENT_SECRET,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                },
            )
            if token_res.status_code != 200:
                return None

            token_data = token_res.json()
            expires_in = token_data.get("expires_in")
            expires_at = datetime.now(UTC) + timedelta(seconds=expires_in) if expires_in else None

            return ConnectorAuthResult(
                credentials={
                    "access_token": token_data.get("access_token"),
                    "refresh_token": token_data.get("refresh_token") or refresh_token,
                    "token_type": token_data.get("token_type", "bearer"),
                },
                scopes=token_data.get("scope", "").split(),
                expires_at=expires_at,
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        token = credentials.get("access_token")
        if not token:
            return ConnectorStatusResult(status="not_connected", error_message="No access token stored.")

        base = self._get_base_url()
        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                f"{base}/api/v4/user",
                headers={"Authorization": f"Bearer {token}"},
            )
            if res.status_code == 200:
                return ConnectorStatusResult(status="connected", metadata=metadata)
            elif res.status_code in (401, 403):
                return ConnectorStatusResult(status="expired", error_message="GitLab token expired or unauthorized.")
            else:
                return ConnectorStatusResult(
                    status="error", error_message=f"GitLab API error (HTTP {res.status_code})."
                )


class BitbucketConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "bitbucket"
    name = "Bitbucket"
    authentication_type = "oauth2"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="bitbucket.list_repositories",
            title="List Repositories",
            description="Enumerate workspace repositories and projects",
            required_scopes=["repository"],
            risk_level="read",
        ),
        ConnectorCapabilityDefinition(
            name="bitbucket.manage_pull_requests",
            title="Manage Pull Requests",
            description="Inspect, comment, and create pull requests",
            required_scopes=["pullrequest:write"],
            risk_level="write",
            requires_approval=True,
        ),
    ]

    def is_configured(self) -> bool:
        return bool(settings.CONNECTOR_BITBUCKET_CLIENT_ID and settings.CONNECTOR_BITBUCKET_CLIENT_SECRET)

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        if not self.is_configured():
            raise ValueError("Bitbucket OAuth credentials are not configured.")

        scope_str = " ".join(scopes or ["account", "repository"])
        params = {
            "client_id": settings.CONNECTOR_BITBUCKET_CLIENT_ID,
            "response_type": "code",
            "state": state,
            "scope": scope_str,
            "redirect_uri": redirect_uri,
        }
        if code_challenge:
            params["code_challenge"] = code_challenge
            params["code_challenge_method"] = "S256"

        return f"https://bitbucket.org/site/oauth2/authorize?{urllib.parse.urlencode(params)}"

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            payload = {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri,
            }
            if code_verifier:
                payload["code_verifier"] = code_verifier

            token_res = await client.post(
                "https://bitbucket.org/site/oauth2/access_token",
                auth=(settings.CONNECTOR_BITBUCKET_CLIENT_ID, settings.CONNECTOR_BITBUCKET_CLIENT_SECRET),
                data=payload,
            )
            if token_res.status_code != 200:
                raise ValueError(f"Bitbucket token exchange failed: {token_res.text}")

            token_data = token_res.json()
            access_token = token_data.get("access_token")
            expires_in = token_data.get("expires_in")
            expires_at = datetime.now(UTC) + timedelta(seconds=expires_in) if expires_in else None

            # Get user info
            user_res = await client.get(
                "https://api.bitbucket.org/2.0/user",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_data = user_res.json() if user_res.status_code == 200 else {}
            username = user_data.get("username") or user_data.get("display_name") or "Bitbucket Account"

            return ConnectorAuthResult(
                credentials={
                    "access_token": access_token,
                    "refresh_token": token_data.get("refresh_token"),
                    "token_type": token_data.get("token_type", "bearer"),
                },
                scopes=token_data.get("scopes", "").split() or ["account", "repository"],
                expires_at=expires_at,
                metadata={
                    "username": user_data.get("username"),
                    "display_name": user_data.get("display_name"),
                    "uuid": user_data.get("uuid"),
                },
                suggested_display_name=f"Bitbucket ({username})",
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        token = credentials.get("access_token")
        if not token:
            return ConnectorStatusResult(status="not_connected", error_message="No access token stored.")

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                "https://api.bitbucket.org/2.0/user",
                headers={"Authorization": f"Bearer {token}"},
            )
            if res.status_code == 200:
                return ConnectorStatusResult(status="connected", metadata=metadata)
            elif res.status_code in (401, 403):
                return ConnectorStatusResult(status="expired", error_message="Bitbucket authorization expired.")
            else:
                return ConnectorStatusResult(
                    status="error", error_message=f"Bitbucket API error (HTTP {res.status_code})."
                )


class SlackConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "slack"
    name = "Slack"
    authentication_type = "oauth2"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="slack.send_message",
            title="Send Channel Message",
            description="Post announcements, alerts, and agent messages to Slack channels",
            required_scopes=["chat:write"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="slack.read_channels",
            title="Read Channels",
            description="List public channels and channel metadata",
            required_scopes=["channels:read"],
            risk_level="read",
        ),
    ]

    def is_configured(self) -> bool:
        return bool(settings.CONNECTOR_SLACK_CLIENT_ID and settings.CONNECTOR_SLACK_CLIENT_SECRET)

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        if not self.is_configured():
            raise ValueError("Slack OAuth credentials are not configured.")

        scope_str = ",".join(scopes or ["channels:read", "chat:write", "users:read"])
        params = {
            "client_id": settings.CONNECTOR_SLACK_CLIENT_ID,
            "scope": scope_str,
            "redirect_uri": redirect_uri,
            "state": state,
        }
        return f"https://slack.com/oauth/v2/authorize?{urllib.parse.urlencode(params)}"

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            token_res = await client.post(
                "https://slack.com/api/oauth.v2.access",
                data={
                    "client_id": settings.CONNECTOR_SLACK_CLIENT_ID,
                    "client_secret": settings.CONNECTOR_SLACK_CLIENT_SECRET,
                    "code": code,
                    "redirect_uri": redirect_uri,
                },
            )
            token_data = token_res.json()
            if not token_data.get("ok"):
                raise ValueError(f"Slack OAuth authorization failed: {token_data.get('error', 'unknown_error')}")

            access_token = token_data.get("access_token")
            team_info = token_data.get("team", {})
            team_name = team_info.get("name") or "Slack Team"
            raw_scopes = token_data.get("scope", "")
            granted_scopes = [s.strip() for s in raw_scopes.split(",") if s.strip()]

            return ConnectorAuthResult(
                credentials={
                    "access_token": access_token,
                    "bot_user_id": token_data.get("bot_user_id"),
                    "token_type": token_data.get("token_type", "bot"),
                },
                scopes=granted_scopes,
                metadata={
                    "team_id": team_info.get("id"),
                    "team_name": team_name,
                    "bot_user_id": token_data.get("bot_user_id"),
                    "authed_user": token_data.get("authed_user"),
                },
                suggested_display_name=f"Slack ({team_name})",
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        token = credentials.get("access_token")
        if not token:
            return ConnectorStatusResult(status="not_connected", error_message="No bot token stored.")

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.post(
                "https://slack.com/api/auth.test",
                headers={"Authorization": f"Bearer {token}"},
            )
            data = res.json()
            if data.get("ok"):
                return ConnectorStatusResult(status="connected", metadata=metadata)
            elif data.get("error") in ("token_revoked", "invalid_auth", "account_inactive"):
                return ConnectorStatusResult(
                    status="expired", error_message=f"Slack token invalid: {data.get('error')}"
                )
            else:
                return ConnectorStatusResult(status="error", error_message=f"Slack check failed: {data.get('error')}")


class DiscordConnectorAdapter(BaseCloudConnectorAdapter):
    provider = "discord"
    name = "Discord"
    authentication_type = "oauth2"
    capabilities = [
        ConnectorCapabilityDefinition(
            name="discord.send_messages",
            title="Send Channel Messages",
            description="Publish notification messages and alerts to Discord servers",
            required_scopes=["identify", "guilds"],
            risk_level="write",
        ),
        ConnectorCapabilityDefinition(
            name="discord.list_guilds",
            title="List Servers (Guilds)",
            description="Inspect Discord servers where the bot/user integration is active",
            required_scopes=["guilds"],
            risk_level="read",
        ),
    ]

    def is_configured(self) -> bool:
        return bool(settings.CONNECTOR_DISCORD_CLIENT_ID and settings.CONNECTOR_DISCORD_CLIENT_SECRET)

    async def get_authorization_url(
        self,
        state: str,
        redirect_uri: str,
        scopes: list[str] | None = None,
        code_challenge: str | None = None,
    ) -> str:
        if not self.is_configured():
            raise ValueError("Discord OAuth credentials are not configured.")

        scope_str = " ".join(scopes or ["identify", "guilds"])
        params = {
            "client_id": settings.CONNECTOR_DISCORD_CLIENT_ID,
            "response_type": "code",
            "redirect_uri": redirect_uri,
            "scope": scope_str,
            "state": state,
            "prompt": "consent",
        }
        if code_challenge:
            params["code_challenge"] = code_challenge
            params["code_challenge_method"] = "S256"

        return f"https://discord.com/api/oauth2/authorize?{urllib.parse.urlencode(params)}"

    async def handle_callback(
        self,
        code: str,
        redirect_uri: str,
        code_verifier: str | None = None,
    ) -> ConnectorAuthResult:
        async with httpx.AsyncClient(timeout=15.0) as client:
            payload = {
                "client_id": settings.CONNECTOR_DISCORD_CLIENT_ID,
                "client_secret": settings.CONNECTOR_DISCORD_CLIENT_SECRET,
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri,
            }
            if code_verifier:
                payload["code_verifier"] = code_verifier

            token_res = await client.post(
                "https://discord.com/api/oauth2/token",
                data=payload,
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            if token_res.status_code != 200:
                raise ValueError(f"Discord token exchange failed: {token_res.text}")

            token_data = token_res.json()
            access_token = token_data.get("access_token")
            expires_in = token_data.get("expires_in")
            expires_at = datetime.now(UTC) + timedelta(seconds=expires_in) if expires_in else None

            # User info check
            user_res = await client.get(
                "https://discord.com/api/v10/users/@me",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            user_data = user_res.json() if user_res.status_code == 200 else {}
            username = user_data.get("username") or "Discord User"

            return ConnectorAuthResult(
                credentials={
                    "access_token": access_token,
                    "refresh_token": token_data.get("refresh_token"),
                    "token_type": token_data.get("token_type", "bearer"),
                },
                scopes=token_data.get("scope", "").split() or ["identify", "guilds"],
                expires_at=expires_at,
                metadata={
                    "username": username,
                    "id": user_data.get("id"),
                    "avatar": user_data.get("avatar"),
                },
                suggested_display_name=f"Discord ({username})",
            )

    async def get_connection_status(
        self,
        credentials: dict[str, Any],
        metadata: dict[str, Any],
    ) -> ConnectorStatusResult:
        token = credentials.get("access_token")
        if not token:
            return ConnectorStatusResult(status="not_connected", error_message="No access token stored.")

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                "https://discord.com/api/v10/users/@me",
                headers={"Authorization": f"Bearer {token}"},
            )
            if res.status_code == 200:
                return ConnectorStatusResult(status="connected", metadata=metadata)
            elif res.status_code in (401, 403):
                return ConnectorStatusResult(status="expired", error_message="Discord token expired or unauthorized.")
            else:
                return ConnectorStatusResult(
                    status="error", error_message=f"Discord API error (HTTP {res.status_code})."
                )
