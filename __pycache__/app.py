"""
Mysuru 3D Map · Interactive Travel-Direction Traffic Signal Web Application
===========================================================================
Serves the full 100% offline interactive 3D map website locally with:
- Full OpenStreetMap road network & 3D extruded buildings
- All 206 multi-pole traffic signals with programmed clockwise cycles
- Pickup (From) to Destination (To) routing
- Travel-direction signal filtering (only the incoming approach signal is shown)
- Live Green/Red indicator and second-by-second countdown timer floating next to each signal
- Zero external APIs or internet access required
"""

import sys
import zipfile
import threading
import socket
import webbrowser
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

BASE_DIR = Path(__file__).resolve().parent

def detect_and_extract_map_assets() -> Path:
    """Detects and validates the 3D map files in the same folder."""
    map_dir = BASE_DIR / "mysore-3d-map"
    zip_path = BASE_DIR / "mysore-3d-map.zip"

    has_dir = map_dir.is_dir() and (map_dir / "vendor" / "maplibre-gl.js").exists()

    if not has_dir:
        candidate_zips = list(BASE_DIR.glob("*3d*map*.zip")) + list(BASE_DIR.glob("*.zip"))
        if zip_path.exists():
            target_zip = zip_path
        elif candidate_zips:
            target_zip = candidate_zips[0]
        else:
            raise FileNotFoundError(
                f"No 3D map archive found in {BASE_DIR}. "
                "Please place 'mysore-3d-map.zip' or 'mysore-3d-map' directory here."
            )

        print(f"[MAP DETECTOR] Extracting 3D map from {target_zip.name}...", flush=True)
        with zipfile.ZipFile(target_zip, 'r') as zf:
            zf.extractall(BASE_DIR)
        print("[MAP DETECTOR] Extraction complete.", flush=True)
    else:
        print(f"[MAP DETECTOR] Found 3D map directory: {map_dir.name}", flush=True)

    return map_dir

def find_available_port(start_port: int = 8000, max_attempts: int = 50) -> int:
    """Finds an available local port."""
    for port in range(start_port, start_port + max_attempts):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return start_port

class OfflineMapRequestHandler(SimpleHTTPRequestHandler):
    """Serves the full 3D interactive map website with correct MIME types."""
    def __init__(self, *args, directory=None, **kwargs):
        super().__init__(*args, directory=str(directory), **kwargs)

    def do_GET(self):
        # Serve index.html on root
        if self.path in ('/', '/index', ''):
            self.path = '/index.html'
        return super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def guess_type(self, path):
        ctype = super().guess_type(path)
        if path.endswith('.js'):
            return 'application/javascript'
        if path.endswith('.css'):
            return 'text/css'
        if path.endswith('.json') or path.endswith('.geojson'):
            return 'application/json'
        return ctype

def main():
    map_dir = detect_and_extract_map_assets()
    port = find_available_port(8000)
    server_url = f"http://127.0.0.1:{port}"

    print("=" * 76, flush=True)
    print("🚦 MYSURU DISTRICT 3D MAP · INTERACTIVE TRAFFIC SIGNAL WEBSITE", flush=True)
    print("=" * 76, flush=True)
    print(f"[*] Map Root Directory:     {map_dir}", flush=True)
    print(f"[*] Local Website URL:      {server_url}", flush=True)
    print("[*] 3D Engine:              MapLibre GL JS + Extruded 3D Buildings & Landmarks", flush=True)
    print("[*] Signals Registered:     All 206 multi-pole signals across Mysuru City", flush=True)
    print("[*] Directional Filtering:  Active (Shows oncoming approach signal only)", flush=True)
    print("[*] Live Countdown:         Ticking Green/Red timer badges on all route signals", flush=True)
    print("[*] Offline Guarantee:      100% Offline (Zero external network dependencies)", flush=True)
    print("=" * 76, flush=True)
    print("\nOpening interactive website in your default browser...", flush=True)
    print("Press Ctrl+C in this terminal to stop the server.\n", flush=True)

    # Launch browser automatically after 0.8 seconds
    def open_browser():
        try:
            webbrowser.open(server_url)
        except Exception:
            pass

    threading.Timer(0.8, open_browser).start()

    handler = lambda *args, **kwargs: OfflineMapRequestHandler(*args, directory=map_dir, **kwargs)
    with ThreadingHTTPServer(('127.0.0.1', port), handler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n[!] Web server stopped. Goodbye!", flush=True)
            sys.exit(0)

if __name__ == "__main__":
    main()
