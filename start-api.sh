#!/bin/bash
export DATABASE_URL="postgresql://waxxaa:confiaenmibro@localhost:5432/confiaenmibro"
export JWT_SECRET="dev-change-me"
export ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
export TIGERBEETLE_ADDRESS="127.0.0.1:3000"
cd /home/waxxaa/Documents/proyectos/confiaenmibro/confiaenmibro/apps/api
exec npx ts-node --transpile-only src/main
