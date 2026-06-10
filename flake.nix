{
  description = "Development shell for SakuraStreamFrontend";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  };

  outputs = { nixpkgs, ... }:
    let
      systems = [
        "aarch64-darwin"
        "x86_64-darwin"
      ];

      forAllSystems = nixpkgs.lib.genAttrs systems;
    in
    {
      devShells = forAllSystems (system:
        let
          pkgs = import nixpkgs {
            inherit system;
          };
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              git
              go
              nodejs_22
              pkg-config
              wails
            ];

            shellHook = ''
              export CGO_ENABLED=1

              echo "SakuraStreamFrontend dev shell"
              echo "Tools: git $(git --version | awk '{print $3}'), go $(go version | awk '{print $3}'), node $(node --version), npm $(npm --version), wails $(wails version | head -n 1)"
            '';
          };
        });
    };
}
