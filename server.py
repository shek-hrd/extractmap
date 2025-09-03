#!/usr/bin/env python3
"""
Simple HTTP server to serve the Prague transit map files
"""

import http.server
import socketserver
import os
import sys
from pathlib import Path

# Set the directory to serve files from
os.chdir(Path(__file__).parent)

class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Add CORS headers to allow cross-origin requests
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def guess_type(self, path):
        # Ensure .txt files are served as text/plain
        if path.endswith('.txt'):
            return 'text/plain'
        return super().guess_type(path)

def main():
    PORT = 8000
    
    print(f"Starting server at http://localhost:{PORT}")
    print(f"Serving files from: {os.getcwd()}")
    print(f"Open http://localhost:{PORT}/map-viewer.html to view the map")
    print("Press Ctrl+C to stop the server")
    
    try:
        with socketserver.TCPServer(("", PORT), CustomHTTPRequestHandler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        sys.exit(0)
    except OSError as e:
        if e.errno == 10048:  # Port already in use on Windows
            print(f"Port {PORT} is already in use. Try a different port or stop the existing server.")
            sys.exit(1)
        else:
            raise

if __name__ == "__main__":
    main()