#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password DATABASE_PASSWORD
\getenv app_database POSTGRES_DB
CREATE ROLE chaka_app WITH LOGIN PASSWORD :'app_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
ALTER DATABASE :"app_database" OWNER TO chaka_app;
GRANT ALL ON SCHEMA public TO chaka_app;
SQL
