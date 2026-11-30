.PHONY: help
help: ## コマンドの一覧を表示する
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-12s %s\n", $$1, $$2}'

.PHONY: setup
setup: ## 依存を入れ、国境を取る
	npm ci
	npm run boundaries

.PHONY: dev
dev: ## 手元でサイトを開く（http://localhost:5173/）
	npm run dev

.PHONY: check
check: ## 型・単体テスト・ビルドを検査する（CI と同じ）
	npm run check

.PHONY: fetch-data
fetch-data: ## StatCounter と World Bank から取り直し、public/data/ を書き出す
	npm run data -- --fresh

.PHONY: fetch-boundaries
fetch-boundaries: ## iHideck/geojson の国境を、boundaries.json の版で取り直す
	npm run boundaries
