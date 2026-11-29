#!/bin/bash
set -e

# Initialize isolated databases for HarnessForge
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    SELECT 'CREATE DATABASE harnessforge_landlord'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'harnessforge_landlord')\gexec
    SELECT 'CREATE DATABASE harnessforge_utilities'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'harnessforge_utilities')\gexec
    SELECT 'CREATE DATABASE harnessforge_demo'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'harnessforge_demo')\gexec
EOSQL

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "harnessforge_demo" <<-EOSQL
    CREATE EXTENSION IF NOT EXISTS vector;
EOSQL

