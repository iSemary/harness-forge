# Cloud Connectors — OAuth & Security Configuration Guide

This guide details how to configure OAuth 2.0 applications, encryption keys, and cloud credentials for **HarnessForge Cloud Connectors**.

---

## 1. Credential Encryption & Key Management

All sensitive tokens, secrets, and private keys are encrypted with **AES-256-GCM** before persistence in tenant databases (`harnessforge_{tenant_slug}.workspace_connections`). Plaintext credentials are never written to disk, returned in API payloads, or exposed to LLM context.

### Generating the Encryption Key

Generate a cryptographically secure 32-byte (256-bit) key:

```bash
# Hex format (64 characters)
python3 -c "import secrets; print(secrets.token_hex(32))"

# Or Base64 format (44 characters)
python3 -c "import secrets, base64; print(base64.b64encode(secrets.token_bytes(32)).decode())"
```

Configure in `backend/.env`:

```env
# Optional key ID prefix (e.g., 'v1:...') or raw key string
CONNECTOR_ENCRYPTION_KEY="v1:0c790e3cd051f92207dea951942b449c31f5c3f175acd3cc036cfa27125f876c"
```

### Rotating Encryption Keys

HarnessForge supports zero-downtime key rotation:

1. Promote your new key to `CONNECTOR_ENCRYPTION_KEY`:
   ```env
   CONNECTOR_ENCRYPTION_KEY="v2:8f43a9b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9"
   ```
2. Move the retired key into `CONNECTOR_ENCRYPTION_PREVIOUS_KEYS` (comma-separated if multiple):
   ```env
   CONNECTOR_ENCRYPTION_PREVIOUS_KEYS="v1:0c790e3cd051f92207dea951942b449c31f5c3f175acd3cc036cfa27125f876c"
   ```
3. Existing connections remain decryptable with their stored `key_version`. Calling `POST /apis/v1/cloud-connectors/connections/{id}/rotate` or clicking **Rotate Keys** in the UI re-encrypts the record under the new primary key.

---

## 2. GitHub OAuth App Setup

1. In GitHub, go to **Settings** > **Developer settings** > **OAuth Apps** > **New OAuth App**.
2. Fill in application details:
   - **Application name**: `HarnessForge Connectors (Workspace)`
   - **Homepage URL**: `http://harness-forge.test:8085` (or your production root URL)
   - **Authorization callback URL**:
     ```
     http://harness-forge.test:8085/apis/v1/cloud-connectors/github/callback
     ```
3. Click **Register application**, generate a new client secret, and copy your credentials into `backend/.env`:
   ```env
   CONNECTOR_GITHUB_CLIENT_ID="Iv1.xxxxxxxxxxxx"
   CONNECTOR_GITHUB_CLIENT_SECRET="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   ```

**Default Scopes**: `read:user`, `repo`.

---

## 3. GitLab OAuth App Setup

1. In GitLab, navigate to **User Settings** (or Group Settings) > **Applications**.
2. Configure application details:
   - **Name**: `HarnessForge Cloud Connectors`
   - **Redirect URI**:
     ```
     http://harness-forge.test:8085/apis/v1/cloud-connectors/gitlab/callback
     ```
   - **Confidential**: Checked (Yes)
   - **Scopes**: Check `read_user` and `read_api` (or `api` if repository mutation is needed).
3. Save and copy credentials into `backend/.env`:
   ```env
   CONNECTOR_GITLAB_CLIENT_ID="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   CONNECTOR_GITLAB_CLIENT_SECRET="gloas-xxxxxxxxxxxxxxxxxxxxxxxx"
   CONNECTOR_GITLAB_BASE_URL="https://gitlab.com" # or self-hosted instance URL
   ```

---

## 4. Bitbucket OAuth App Setup

1. In Bitbucket, open **Workspace settings** > **OAuth consumers** > **Add consumer**.
2. Configure settings:
   - **Name**: `HarnessForge Connectors`
   - **Callback URL**:
     ```
     http://harness-forge.test:8085/apis/v1/cloud-connectors/bitbucket/callback
     ```
   - **Permissions**:
     - *Account*: Read
     - *Repositories*: Read & Write
     - *Pull requests*: Read & Write
3. Save and copy Key & Secret into `backend/.env`:
   ```env
   CONNECTOR_BITBUCKET_CLIENT_ID="xxxxxxxxxxxxxxxxxx"
   CONNECTOR_BITBUCKET_CLIENT_SECRET="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   ```

---

## 5. Slack App Setup

1. Navigate to [api.slack.com/apps](https://api.slack.com/apps) and click **Create New App** > **From scratch**.
2. In **OAuth & Permissions** > **Redirect URLs**, add:
   ```
   http://harness-forge.test:8085/apis/v1/cloud-connectors/slack/callback
   ```
3. Under **Scopes** > **Bot Token Scopes**, add:
   - `channels:read`
   - `chat:write`
   - `users:read`
4. Under **Basic Information** > **App Credentials**, copy credentials into `backend/.env`:
   ```env
   CONNECTOR_SLACK_CLIENT_ID="0000000000.0000000000"
   CONNECTOR_SLACK_CLIENT_SECRET="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   ```

---

## 6. Discord App Setup

1. Go to the [Discord Developer Portal](https://discord.com/developers/applications) and create a **New Application**.
2. Open **OAuth2** > **General** and add redirect URI:
   ```
   http://harness-forge.test:8085/apis/v1/cloud-connectors/discord/callback
   ```
3. Copy Client ID and Client Secret into `backend/.env`:
   ```env
   CONNECTOR_DISCORD_CLIENT_ID="123456789012345678"
   CONNECTOR_DISCORD_CLIENT_SECRET="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   ```

---

## 7. Cloud Providers Manual Credentials

### AWS (Amazon Web Services)
- Required inputs:
  - **Access Key ID**: IAM user or role key ID (`AKIA...`)
  - **Secret Access Key**: Secret key
  - **Default Region**: e.g., `us-east-1`
  - **Session Token**: Optional temporary STS token
- Verification: Validated on connection via pure-Python AWS Signature Version 4 against `sts.GetCallerIdentity`.

### Google Cloud Platform (GCP)
- Required inputs:
  - **Service Account Key (JSON)**: Paste the downloaded JSON key file from GCP IAM & Admin.
  - **Project ID**: Optional project ID override (defaults to `project_id` inside JSON).
- Verification: Validated on connection via an RS256 JWT assertion exchanged with Google OAuth token service.

### Microsoft Azure
- Required inputs:
  - **Directory (Tenant) ID**: Entra ID tenant GUID
  - **Application (Client) ID**: App registration client GUID
  - **Client Secret**: App registration client secret
  - **Subscription ID**: Optional default subscription GUID
- Verification: Validated on connection via OAuth2 client_credentials token grant against Microsoft login endpoint.
