{
  description = "My personal website";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs?ref=nixos-unstable";
    flake-parts.url = "github:hercules-ci/flake-parts";
    systems.url = "github:UnstoppableMango/nix-systems";

    treefmt-nix = {
      url = "github:numtide/treefmt-nix";
      inputs.nixpkgs.follows = "nixpkgs";
    };

    mangonix = {
      url = "github:UnstoppableMango/nix";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.flake-parts.follows = "flake-parts";
      inputs.treefmt-nix.follows = "treefmt-nix";
      inputs.systems.follows = "systems";
    };
  };

  outputs =
    inputs@{ flake-parts, ... }:
    flake-parts.lib.mkFlake { inherit inputs; } {
      systems = import inputs.systems;
      imports = with inputs; [
        mangonix.flakeModules.ci
        systems.flakeModule or { }
        treefmt-nix.flakeModule
      ];

      perSystem =
        { pkgs, ... }:
        {
          devShells.default = pkgs.mkShellNoCC {
            packages =
              with pkgs;
              [
                azure-cli
                concurrently
                dotnetCorePackages.sdk_10_0
                eslint
                exiftool
                fable # TODO: Not on darwin
                fantomas
                git
                gnumake
                imagemagick
                mocha
                nil
                nodejs_22
                pulumi
                shellcheck
                tailwindcss_4
                typescript-go
                webpack-cli
              ]
              ++ (with pkgs.pulumiPackages; [
                pulumi-nodejs
              ]);
          };

          treefmt = {
            programs.nixfmt.enable = true;
          };
        };
    };
}
