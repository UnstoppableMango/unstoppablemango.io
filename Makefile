NPM    ?= npm
NIX    ?= nix

check:
	$(NIX) flake check

.PHONY: build
build:
	$(NPM) run build

.PHONY: infra
infra: build
	$(NPM) --prefix infra run deploy
