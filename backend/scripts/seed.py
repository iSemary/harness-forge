import asyncio

from sqlalchemy import select

import app.models  # noqa: F401
from app.core.database import AsyncSessionLocal, Base, engine
from app.core.security import hash_password
from app.modules.agents.models import Agent
from app.modules.audit.models import ActivityLog
from app.modules.executions.models import Execution
from app.modules.memberships.models import Membership, User
from app.modules.notifications.models import Notification
from app.modules.projects.models import Project
from app.modules.tenants.models import Tenant


async def seed() -> None:
    print("Initializing core schema and seeding database...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # 1. Demo tenant
        demo_tenant = (
            await session.execute(select(Tenant).where(Tenant.slug == "demo"))
        ).scalar_one_or_none()
        if not demo_tenant:
            demo_tenant = Tenant(
                name="Demo Organization",
                slug="demo",
                plan="pro",
                is_active=True,
                settings={
                    "workspace_name": "Demo Organization",
                    "timezone": "UTC",
                    "default_model": "gpt-4o",
                    "max_tokens_per_run": "16000",
                    "audit_logging_enabled": True,
                    "email_notifications": True,
                    "webhook_alerts": False,
                },
            )
            session.add(demo_tenant)
            await session.flush()
            print("Created 'demo' tenant")

        # 2. Users
        admin_user = (
            await session.execute(select(User).where(User.email == "admin@harness-forge.test"))
        ).scalar_one_or_none()
        if not admin_user:
            admin_user = User(
                email="admin@harness-forge.test",
                full_name="System Admin",
                hashed_password=hash_password("Password123!"),
                is_active=True,
                is_super_admin=True,
            )
            session.add(admin_user)
            await session.flush()

        for email, name, role in [
            ("developer@harness-forge.test", "Lead Developer", "developer"),
            ("reviewer@harness-forge.test", "QA Reviewer", "reviewer"),
        ]:
            u = (await session.execute(select(User).where(User.email == email))).scalar_one_or_none()
            if not u:
                u = User(
                    email=email,
                    full_name=name,
                    hashed_password=hash_password("Password123!"),
                    is_active=True,
                    is_super_admin=False,
                )
                session.add(u)
                await session.flush()
            m = (
                await session.execute(
                    select(Membership).where(
                        Membership.user_id == u.id, Membership.tenant_id == demo_tenant.id
                    )
                )
            ).scalar_one_or_none()
            if not m:
                session.add(Membership(user_id=u.id, tenant_id=demo_tenant.id, role=role))

        admin_m = (
            await session.execute(
                select(Membership).where(
                    Membership.user_id == admin_user.id, Membership.tenant_id == demo_tenant.id
                )
            )
        ).scalar_one_or_none()
        if not admin_m:
            session.add(Membership(user_id=admin_user.id, tenant_id=demo_tenant.id, role="admin"))

        # 3. Projects
        existing_projects = (
            await session.execute(select(Project).where(Project.tenant_id == demo_tenant.id))
        ).scalars().all()
        if not existing_projects:
            p1 = Project(
                tenant_id=demo_tenant.id,
                name="Support Triage Pipeline",
                slug="support-triage",
                environment="production",
                status="active",
                repo_url="https://github.com/harness-forge/support-triage",
                description="Automated customer ticket classification and routing",
            )
            p2 = Project(
                tenant_id=demo_tenant.id,
                name="Code Review Copilot",
                slug="code-review-copilot",
                environment="staging",
                status="active",
                repo_url="https://github.com/harness-forge/code-review-copilot",
                description="PR diff analyzer and security policy checker",
            )
            p3 = Project(
                tenant_id=demo_tenant.id,
                name="Docs Sync Worker",
                slug="docs-sync",
                environment="development",
                status="paused",
                description="Keeps API docs synchronized with OpenAPI schemas",
            )
            session.add_all([p1, p2, p3])
            await session.flush()

            a1 = Agent(
                tenant_id=demo_tenant.id,
                project_id=p1.id,
                name="Triage Classifier",
                role="Ticket Router",
                model="gpt-4o",
                status="active",
                temperature=0.1,
                system_prompt="Classify incoming tickets by urgency and team.",
            )
            a2 = Agent(
                tenant_id=demo_tenant.id,
                project_id=p2.id,
                name="Security Auditor",
                role="Static & Diff Reviewer",
                model="claude-3-7-sonnet",
                status="active",
                temperature=0.0,
                system_prompt="Audit pull requests for OWASP Top 10 and RBAC regressions.",
            )
            a3 = Agent(
                tenant_id=demo_tenant.id,
                project_id=p3.id,
                name="Schema Writer",
                role="Documentation Synthesizer",
                model="gemini-2.5-pro",
                status="draft",
                temperature=0.3,
            )
            session.add_all([a1, a2, a3])
            await session.flush()

            session.add_all([
                Execution(
                    tenant_id=demo_tenant.id,
                    project_id=p1.id,
                    agent_id=a1.id,
                    run_code="RUN-2026-001",
                    trigger_type="webhook",
                    status="completed",
                    tokens_used=4280,
                    duration_ms=1120,
                    cost_usd=0.04,
                    summary="Triaged 14 tickets with 98% confidence",
                ),
                Execution(
                    tenant_id=demo_tenant.id,
                    project_id=p2.id,
                    agent_id=a2.id,
                    run_code="RUN-2026-002",
                    trigger_type="api",
                    status="completed",
                    tokens_used=8910,
                    duration_ms=2340,
                    cost_usd=0.09,
                    summary="Reviewed PR #142; 0 critical findings",
                ),
                Execution(
                    tenant_id=demo_tenant.id,
                    project_id=p1.id,
                    agent_id=a1.id,
                    run_code="RUN-2026-003",
                    trigger_type="schedule",
                    status="failed",
                    tokens_used=1240,
                    duration_ms=890,
                    cost_usd=0.01,
                    summary="Upstream provider timeout",
                ),
                Execution(
                    tenant_id=demo_tenant.id,
                    project_id=p2.id,
                    agent_id=a2.id,
                    run_code="RUN-2026-004",
                    trigger_type="manual",
                    status="running",
                    tokens_used=3100,
                    duration_ms=650,
                    cost_usd=0.03,
                    summary="Scanning workspace migrations",
                ),
            ])

            session.add(
                ActivityLog(
                    tenant_id=demo_tenant.id,
                    actor_id=admin_user.id,
                    actor_email=admin_user.email,
                    auditable_type="Project",
                    auditable_id=str(p1.id),
                    event="created",
                    new_values={"name": p1.name, "status": p1.status},
                )
            )

            session.add_all([
                Notification(
                    tenant_id=demo_tenant.id,
                    user_id=admin_user.id,
                    title="Execution RUN-2026-003 failed",
                    body="Triage Classifier timed out waiting for upstream provider response.",
                    level="warning",
                    action_url="/dashboard/executions",
                ),
                Notification(
                    tenant_id=demo_tenant.id,
                    user_id=admin_user.id,
                    title="Workspace seeded",
                    body="Demo Organization is ready with sample projects, agents, and executions.",
                    level="info",
                    action_url="/dashboard",
                ),
            ])

        await session.commit()
        print("Seeding completed successfully.")


if __name__ == "__main__":
    asyncio.run(seed())
