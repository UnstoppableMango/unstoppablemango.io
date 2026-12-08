NPM    ?= npm
NIX    ?= nix

check:
	$(NIX) flake check

.PHONY: infra
infra:
	$(NPM) --prefix infra run deploy
