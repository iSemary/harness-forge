import asyncio
import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def _send_sync_smtp(msg: EmailMessage) -> None:
    """Send an EmailMessage synchronously over SMTP."""
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_USER and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


class EmailService:
    """Application service for sending transactional emails via SMTP.

    Provides methods for sending password reset and welcome emails asynchronously.
    """

    @staticmethod
    async def send_email(
        to_email: str,
        subject: str,
        html_content: str,
        text_content: str | None = None,
    ) -> bool:
        """Send an email asynchronously via SMTP."""
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{settings.EMAILS_FROM_NAME} <{settings.EMAILS_FROM_EMAIL}>"
        msg["To"] = to_email

        if not text_content:
            text_content = html_content.replace("<br>", "\n").replace("</p>", "\n\n")

        msg.set_content(text_content)
        msg.add_alternative(html_content, subtype="html")

        try:
            await asyncio.to_thread(_send_sync_smtp, msg)
            logger.info("Sent email to %s: '%s'", to_email, subject)
            return True
        except Exception as e:
            logger.error("Failed to send email to %s: %s", to_email, str(e), exc_info=True)
            return False

    @staticmethod
    async def send_password_reset_email(
        to_email: str,
        reset_url: str,
        user_name: str | None = None,
    ) -> bool:
        """Send a password reset email."""
        display_name = user_name or "there"
        subject = "Reset your HarnessForge password"

        html_content = f"""
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset your password</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #f4f4f5;
      margin: 0;
      padding: 32px 16px;
      color: #18181b;
    }}
    .container {{
      max-width: 520px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 12px;
      border: 1px solid #e4e4e7;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
    }}
    .header {{
      background: #09090b;
      padding: 24px;
      text-align: center;
      color: #ffffff;
    }}
    .header h1 {{
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }}
    .content {{
      padding: 32px 24px;
    }}
    .content p {{
      margin: 0 0 16px 0;
      font-size: 15px;
      line-height: 1.6;
      color: #3f3f46;
    }}
    .button-container {{
      text-align: center;
      margin: 28px 0;
    }}
    .button {{
      display: inline-block;
      background-color: #09090b;
      color: #ffffff !important;
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
      padding: 12px 28px;
      border-radius: 8px;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    }}
    .footnote {{
      font-size: 13px;
      color: #71717a;
      border-top: 1px solid #f4f4f5;
      padding-top: 20px;
      margin-top: 24px;
      word-break: break-all;
    }}
    .footer {{
      background: #fafafa;
      padding: 16px 24px;
      text-align: center;
      font-size: 12px;
      color: #a1a1aa;
      border-top: 1px solid #e4e4e7;
    }}
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>HarnessForge</h1>
    </div>
    <div class="content">
      <p>Hello {display_name},</p>
      <p>We received a request to reset your password. Click the button below to choose a new password:</p>
      <div class="button-container">
        <a href="{reset_url}" class="button" target="_blank">Reset Password</a>
      </div>
      <p>This link is valid for <strong>60 minutes</strong>.
      If you did not request this, you can safely ignore this email.</p>
      <div class="footnote">
        <p>If the button doesn't work, copy and paste this link into your browser:</p>
        <p><a href="{reset_url}" style="color: #2563eb;">{reset_url}</a></p>
      </div>
    </div>
    <div class="footer">
      &copy; {settings.PROJECT_NAME} &bull; Autonomous Agentic Platform
    </div>
  </div>
</body>
</html>
"""
        text_content = f"""Hello {display_name},

We received a request to reset the password for your HarnessForge account.
Please visit the following URL to choose a new password:

{reset_url}

This link is valid for 60 minutes.
If you did not request a password reset, you can safely ignore this email.

— The {settings.PROJECT_NAME} Team
"""
        return await EmailService.send_email(
            to_email=to_email,
            subject=subject,
            html_content=html_content,
            text_content=text_content,
        )

    @staticmethod
    async def send_welcome_email(
        to_email: str,
        user_name: str,
        workspace_name: str,
        workspace_url: str,
    ) -> bool:
        """Send a welcome email on registration."""
        subject = f"Welcome to HarnessForge, {user_name}!"
        html_content = f"""
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Welcome to HarnessForge</title>
</head>
<body style="font-family: sans-serif; background: #fafafa; padding: 24px; color: #18181b;">
  <div style="max-width: 500px; margin: 0 auto; background: #fff; padding: 24px;
              border-radius: 8px; border: 1px solid #e4e4e7;">
    <h2 style="margin-top: 0;">Welcome to HarnessForge!</h2>
    <p>Hi {user_name},</p>
    <p>Your workspace <strong>{workspace_name}</strong> is ready to use.</p>
    <p>
      <a href="{workspace_url}"
         style="display: inline-block; background: #09090b; color: #fff;
                padding: 10px 20px; text-decoration: none; border-radius: 6px; font-weight: 500;">
        Go to Dashboard
      </a>
    </p>
    <p style="font-size: 13px; color: #71717a; margin-top: 24px;">Thanks for joining HarnessForge.</p>
  </div>
</body>
</html>
"""
        text_content = f"""Welcome to HarnessForge, {user_name}!

Your workspace "{workspace_name}" is ready.
Open your dashboard: {workspace_url}

— The HarnessForge Team
"""
        return await EmailService.send_email(
            to_email=to_email,
            subject=subject,
            html_content=html_content,
            text_content=text_content,
        )
