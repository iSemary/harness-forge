import asyncio

from sqlalchemy import select

import app.models  # noqa: F401
from app.core.database import (
    LandlordBase,
    LandlordSessionLocal,
    TenantDatabaseManager,
    UtilitiesBase,
    UtilitiesSessionLocal,
    landlord_engine,
    utilities_engine,
)
from app.core.security import hash_password
from app.modules.agents.models import Agent
from app.modules.executions.models import Execution
from app.modules.localization.service import LocalizationService
from app.modules.memberships.models import User
from app.modules.models.service import AIModelService
from app.modules.notifications.models import Notification
from app.modules.projects.models import Project
from app.modules.roles.landlord_models import LandlordModelHasRole, LandlordRole
from app.modules.roles.landlord_seeder import LandlordRolePermissionSeeder
from app.modules.roles.models import ModelHasRole, Role
from app.modules.tenants.models import Tenant, TenantOwner
from app.modules.tenants.provisioner import TenantProvisioner
from app.modules.tenants.tenant_models import (
    TenantActivityLog,
    TenantUser,
)


async def seed() -> None:
    print("=" * 60)
    print("HarnessForge 3-Tier Multi-Database Seeding")
    print("=" * 60)

    # --------------------------------------------------------------------------
    # 1. Utilities Database (harnessforge_utilities)
    # --------------------------------------------------------------------------
    print("\n[1/3] Initializing harnessforge_utilities...")
    async with utilities_engine.begin() as conn:
        await conn.run_sync(UtilitiesBase.metadata.create_all)

    async with UtilitiesSessionLocal() as util_session:
        await LocalizationService.ensure_seeded(util_session)
        seeded_models = await AIModelService.ensure_default_models_seeded(util_session)
        print(f"Utilities catalog seeded with languages, translations, and {seeded_models} AI models.")

    # --------------------------------------------------------------------------
    # 2. Landlord Database (harnessforge_landlord)
    # --------------------------------------------------------------------------
    print("\n[2/3] Initializing harnessforge_landlord...")
    async with landlord_engine.begin() as conn:
        await conn.run_sync(LandlordBase.metadata.create_all)

    async with LandlordSessionLocal() as session:
        # Demo tenant registry
        demo_tenant = (
            await session.execute(select(Tenant).where(Tenant.slug == "demo"))
        ).scalar_one_or_none()
        if not demo_tenant:
            demo_tenant = Tenant(
                name="Demo Organization",
                slug="demo",
                database="harnessforge_demo",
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
            print("Registered 'demo' tenant in Landlord database.")
        else:
            demo_tenant.database = "harnessforge_demo"
            await session.flush()

        # Landlord Spatie RBAC (roles & permissions)
        await LandlordRolePermissionSeeder.seed(session)

        # Global users (no is_super_admin column; role assigned via LandlordModelHasRole)
        admin_user = (
            await session.execute(select(User).where(User.email == "admin@harness-forge.test"))
        ).scalar_one_or_none()
        if not admin_user:
            admin_user = User(
                email="admin@harness-forge.test",
                full_name="System Admin",
                hashed_password=hash_password("Password123!"),
                is_active=True,
            )
            session.add(admin_user)
            await session.flush()

        # Ensure admin user has super_admin role in Landlord DB
        super_admin_role = (
            await session.execute(select(LandlordRole).where(LandlordRole.name == "super_admin"))
        ).scalar_one_or_none()
        if super_admin_role:
            has_mr = (
                await session.execute(
                    select(LandlordModelHasRole).where(
                        LandlordModelHasRole.role_id == super_admin_role.id,
                        LandlordModelHasRole.model_id == admin_user.id,
                        LandlordModelHasRole.model_type == "User",
                    )
                )
            ).scalar_one_or_none()
            if not has_mr:
                session.add(
                    LandlordModelHasRole(
                        role_id=super_admin_role.id,
                        model_type="User",
                        model_id=admin_user.id,
                    )
                )

        dev_user = (
            await session.execute(select(User).where(User.email == "developer@harness-forge.test"))
        ).scalar_one_or_none()
        if not dev_user:
            dev_user = User(
                email="developer@harness-forge.test",
                full_name="Lead Developer",
                hashed_password=hash_password("Password123!"),
                is_active=True,
            )
            session.add(dev_user)
            await session.flush()

        reviewer_user = (
            await session.execute(select(User).where(User.email == "reviewer@harness-forge.test"))
        ).scalar_one_or_none()
        if not reviewer_user:
            reviewer_user = User(
                email="reviewer@harness-forge.test",
                full_name="QA Reviewer",
                hashed_password=hash_password("Password123!"),
                is_active=True,
            )
            session.add(reviewer_user)
            await session.flush()

        # Tenant ownerships in landlord registry (replaces memberships)
        for u, role in [(admin_user, "admin"), (dev_user, "developer"), (reviewer_user, "reviewer")]:
            owner = (
                await session.execute(
                    select(TenantOwner).where(
                        TenantOwner.user_id == u.id, TenantOwner.tenant_id == demo_tenant.id
                    )
                )
            ).scalar_one_or_none()
            if not owner:
                session.add(TenantOwner(user_id=u.id, tenant_id=demo_tenant.id, role=role, status="active"))

        await session.commit()
        print("Landlord Spatie RBAC, users, and tenant registry seeded.")

    # --------------------------------------------------------------------------
    # 3. Tenant Database (harnessforge_demo)
    # --------------------------------------------------------------------------
    print("\n[3/3] Provisioning and seeding tenant database harnessforge_demo...")
    await TenantProvisioner.provision_tenant_database("demo")

    async for tenant_session in TenantDatabaseManager.get_tenant_session("harnessforge_demo"):
        # Mirror tenant users
        for u, role_name in [(admin_user, "admin"), (dev_user, "developer"), (reviewer_user, "reviewer")]:
            tu = (
                await tenant_session.execute(select(TenantUser).where(TenantUser.id == u.id))
            ).scalar_one_or_none()
            if not tu:
                tu = TenantUser(
                    id=u.id,
                    email=u.email,
                    full_name=u.full_name,
                    hashed_password=u.hashed_password,
                    is_active=u.is_active,
                )
                tenant_session.add(tu)
                await tenant_session.flush()

            role_obj = (
                await tenant_session.execute(select(Role).where(Role.name == role_name))
            ).scalar_one_or_none()
            if role_obj:
                check_mr = (
                    await tenant_session.execute(
                        select(ModelHasRole).where(
                            ModelHasRole.role_id == role_obj.id,
                            ModelHasRole.model_id == u.id,
                            ModelHasRole.model_type == "User",
                        )
                    )
                ).scalar_one_or_none()
                if not check_mr:
                    tenant_session.add(
                        ModelHasRole(role_id=role_obj.id, model_type="User", model_id=u.id)
                    )

        # Seed projects in tenant DB
        existing_projects = (
            await tenant_session.execute(select(Project).where(Project.tenant_id == demo_tenant.id))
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
            tenant_session.add_all([p1, p2, p3])
            await tenant_session.flush()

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
            tenant_session.add_all([a1, a2, a3])
            await tenant_session.flush()

            tenant_session.add_all([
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

            tenant_session.add(
                TenantActivityLog(
                    tenant_id=demo_tenant.id,
                    actor_id=admin_user.id,
                    actor_email=admin_user.email,
                    auditable_type="Project",
                    auditable_id=str(p1.id),
                    event="created",
                    new_values={"name": p1.name, "status": p1.status},
                )
            )

            tenant_session.add_all([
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

        await tenant_session.commit()
        print("Tenant harnessforge_demo seeded with projects, agents, and executions.")

    print("\nAll 3 database tiers seeded successfully!")


if __name__ == "__main__":
    asyncio.run(seed())
