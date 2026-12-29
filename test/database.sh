#!/bin/sh
# A copy of the tournament database on this computer, to test without touching the real one.
# Needs PostgreSQL 16 running (user postgres, password x) and: npm i --no-save pg
cd "$(dirname "$0")" && cat stand-in.sql ../server/tournaments.sql ../server/tournaments-1.1.sql ../server/tournaments-1.2.sql ../server/tournaments-1.3.sql ../server/tournaments-1.4.sql ../server/tournaments-1.5.sql > /tmp/t.sql && chmod 644 /tmp/t.sql
su postgres -c "psql -q -c \"alter user postgres password 'x'\" -c 'drop database if exists tour_test' -c 'create database tour_test'"
su postgres -c "psql -q tour_test -c 'create role anon' -c 'create role authenticated'" 2>/dev/null
su postgres -c "psql -q -v ON_ERROR_STOP=1 tour_test -c 'create schema extensions' -c 'create extension pgcrypto schema extensions' -f /tmp/t.sql"
