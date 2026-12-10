LUMORA SETUP - neuer Installer (Tauri 2)

VORSCHAU (ohne Installation): dist-web/index.html im Browser oeffnen (simulierte Installation).

.EXE BAUEN
Variante A - ohne etwas zu installieren (GitHub Actions):
  1. Ordner in ein GitHub-Repo hochladen
  2. Tab "Actions" > "Build Lumora Setup" > "Run workflow"
  3. Nach ca. 10 Min. unter "Artifacts" die Lumora-Setup.exe herunterladen
Variante B - auf deinem Windows-PC (Rust + Node installiert):
  cargo install tauri-cli --version "^2" --locked
  cd src-tauri
  cargo tauri build --no-bundle
  -> src-tauri/target/release/lumora-setup.exe

ANPASSEN
  Design:   dist-web/style.css
  Tutorial: dist-web/main.js (Liste SLIDES)
  Download: src-tauri/src/main.rs (LATEST_URL)
