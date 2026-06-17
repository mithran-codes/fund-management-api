.PHONY: up down restart logs seed clean check test

up:
	docker compose down -v
	docker compose up --build -d
	@echo "Waiting for API to be ready..."
	@for i in $$(seq 1 30); do \
		if curl -sf http://localhost:3000/health > /dev/null 2>&1; then \
			echo "Services are ready at http://localhost:3000"; \
			exit 0; \
		fi; \
		sleep 2; \
	done; \
	echo "Timed out waiting for API. Check logs with: make logs"; \
	exit 1

down:
	docker compose down -v

restart:
	docker compose restart api

logs:
	docker compose logs -f api

seed:
	docker compose exec api npx prisma db seed
	docker compose exec redis redis-cli FLUSHALL

clean:
	docker compose down -v
	rm -rf dist/ node_modules/

check:
	docker compose exec api npm run check

test:
	docker compose exec api npm test -- --maxWorkers=2
