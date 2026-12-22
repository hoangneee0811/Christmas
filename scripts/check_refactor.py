"""Đối chiếu bản đơn file được sao lưu trước khi tách với bản hiện tại."""
from pathlib import Path
from html.parser import HTMLParser
import sys

sys.stdout.reconfigure(encoding='utf-8')
root = Path(__file__).resolve().parent.parent


class Source(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.active = None
        self.css = ''
        self.js = ''
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'style':
            self.active = 'css'
        if tag == 'script':
            if 'src' in attrs:
                if not attrs['src'].startswith('http'):
                    self.scripts.append(attrs['src'].split('?', 1)[0])
            elif attrs.get('type', '') in ('', 'text/javascript'):
                self.active = 'js'

    def handle_data(self, data):
        if self.active:
            setattr(self, self.active, getattr(self, self.active) + data)

    def handle_endtag(self, tag):
        if tag in ('style', 'script'):
            self.active = None


backup = root / '_trash/pre-refactor/index-single-file.html'
if not backup.exists():
    sys.exit('Thiếu bản sao cục bộ _trash/pre-refactor/index-single-file.html.')
before = Source()
before.feed(backup.read_text(encoding='utf-8'))
after = Source()
after.feed((root / 'index.html').read_text(encoding='utf-8'))
js = '\n'.join((root / path).read_text(encoding='utf-8') for path in after.scripts)
css = (root / 'css/style.css').read_text(encoding='utf-8')
assert before.js.strip() == js.strip(), 'JavaScript đã thay đổi ngoài việc tách file.'
assert before.css.strip() == css.strip(), 'CSS đã thay đổi ngoài việc tách file.'
print('PASS: toàn bộ JS và CSS giống nguyên văn bản Phần 2; chỉ tách file.')
