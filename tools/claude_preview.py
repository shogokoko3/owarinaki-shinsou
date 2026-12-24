"""Local game preview for Claude Code. Keep the normal game URL unchanged."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Preview(SimpleHTTPRequestHandler):
    def send_head(self):
        url = urlsplit(self.path)
        if url.path in ('/', '/index.html'):
            query = parse_qs(url.query, keep_blank_values=True)
            if query.get('mute') != ['1'] or query.get('build') != ['dev']:
                query['mute'] = ['1']
                query['build'] = ['dev']
                self.send_response(302)
                self.send_header('Location', '/?' + urlencode(query, doseq=True))
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                return None
            self.path = '/index.html'
        # Serve game assets only. Never expose the repository or parent folder.
        file = Path(self.translate_path(self.path)).resolve()
        if file.is_relative_to(ROOT) and file.is_file():
            name = file.relative_to(ROOT)
            if name.as_posix() in ('index.html', 'style.css', 'manifest.webmanifest') or (
                name.parts[0] in ('js', 'icons', 'art', 'audio', 'voices')
                and file.suffix in ('.js', '.png', '.webp', '.json', '.mp3', '.wav')
            ):
                return super().send_head()
        self.send_error(404)


if __name__ == '__main__':
    handler = partial(Preview, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', int(os.environ.get('PORT', '4176'))), handler) as server:
        print(f'http://127.0.0.1:{server.server_port}/?build=dev&mute=1', flush=True)
        server.serve_forever()
