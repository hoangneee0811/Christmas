"""Kiểm tra đường dẫn, JavaScript, HTTP và dung lượng triển khai; không sửa file."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote, quote
from urllib.request import urlopen
import argparse
import fnmatch
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.stdout.reconfigure(encoding='utf-8')


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        value = attrs.get('src') if tag in ('script', 'img') else attrs.get('href') if tag == 'link' else None
        if tag == 'meta' and attrs.get('property') == 'og:image':
            value = attrs.get('content')
        if value:
            self.paths.append(value)
            if tag == 'script' and not urlsplit(value).scheme:
                self.scripts.append(urlsplit(value).path)


def local_path(value, base=ROOT):
    url = urlsplit(value)
    if url.scheme or url.netloc or not url.path:
        return None
    path = unquote(url.path)
    target = Path(os.path.abspath((ROOT if path.startswith('/') else base) / path.lstrip('/')))
    if not target.is_relative_to(ROOT) or not target.resolve().is_relative_to(ROOT):
        raise ValueError(f'Đường dẫn ra ngoài dự án: {value}')
    # So từng thành phần bằng danh sách tên thật, kể cả khi chạy trên Windows.
    current = ROOT
    for part in target.relative_to(ROOT).parts:
        if not current.is_dir() or part not in {p.name for p in current.iterdir()}:
            raise ValueError(f'Thiếu file hoặc sai chữ hoa/thường: {value}')
        current /= part
    if not current.is_file():
        raise ValueError(f'Không phải file: {value}')
    return current.relative_to(ROOT).as_posix()


def deployment_files():
    ignore = ROOT / '.vercelignore'
    patterns = ['.git', '_trash', 'scripts', '__pycache__']
    if ignore.exists():
        patterns = [line.strip().rstrip('/') for line in ignore.read_text(encoding='utf-8').splitlines()
                    if line.strip() and not line.startswith('#')]
    result = []
    for path in ROOT.rglob('*'):
        if not path.is_file():
            continue
        rel = path.relative_to(ROOT).as_posix()
        parts = rel.split('/')
        if any(fnmatch.fnmatch(rel, p) or rel.startswith(p + '/') or p in parts for p in patterns):
            continue
        result.append((rel, path.stat().st_size))
    return sorted(result, key=lambda item: item[1], reverse=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--http', help='Ví dụ http://localhost:8080')
    args = parser.parse_args()
    node = shutil.which('node')
    if not node:
        raise RuntimeError('Cần Node để kiểm tra cú pháp và khai báo JS; không bỏ qua kiểm tra này.')
    html = References()
    html.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
    paths = {'index.html'}
    for value in html.paths:
        path = local_path(value)
        if path:
            paths.add(path)
    for css in (ROOT / 'css').rglob('*.css'):
        for value in re.findall(r'url\(\s*[\'"]?([^\)\'"\s]+)', css.read_text(encoding='utf-8')):
            path = local_path(value, css.parent)
            if path:
                paths.add(path)
    js_files = sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / 'js').glob('*.js'))
    parsed = subprocess.run([node, '--expose-internals', 'scripts/inspect_js.cjs'], cwd=ROOT,
                            input=json.dumps({'files':js_files, 'classic':html.scripts}),
                            encoding='utf-8', capture_output=True, check=True)
    declarations = {}
    count = 0
    for item in json.loads(parsed.stdout):
        for value in item['paths']:
            paths.add(local_path(value))
        if not item['worker']:
            if item['file'] not in html.scripts:
                raise ValueError(f'Script không được nạp: {item["file"]}')
            for declaration in item['declarations']:
                name = declaration['name']
                if name in declarations:
                    raise ValueError(f'Trùng khai báo {name}: {declarations[name]} và {item["file"]}:{declaration["line"]}')
                declarations[name] = f'{item["file"]}:{declaration["line"]}'
                count += 1
    unused = {p.relative_to(ROOT).as_posix() for p in (ROOT / 'assets').rglob('*') if p.is_file()} - paths
    if unused:
        raise ValueError('Ảnh không được tham chiếu: ' + ', '.join(sorted(unused)))
    print(f'PASS: {len(paths)} đường dẫn local tồn tại, đúng chữ hoa/thường; assets không thừa.')
    print(f'PASS: {count} khai báo mức cao nhất, không trùng; worker có phạm vi riêng.')
    for path in js_files:
        subprocess.run([node, '--check', path], cwd=ROOT, capture_output=True, check=True)
    print(f'PASS: node --check cho {len(js_files)} file JS; biên dịch chung các script cổ điển.')
    if args.http:
        for path in sorted(paths):
            with urlopen(args.http.rstrip('/') + '/' + quote(path), timeout=15) as response:
                if response.status != 200:
                    raise ValueError(f'HTTP {response.status}: {path}')
        print(f'PASS: HTTP 200 cho index.html và {len(paths)-1} tài nguyên local, gồm worker và ảnh động.')
    deployed = deployment_files()
    total = sum(size for _, size in deployed)
    print(f'Triển khai: {len(deployed)} file, {total:,} byte ({total / 1024 / 1024:.2f} MiB).')
    print('10 file nặng nhất:')
    for path, size in deployed[:10]:
        print(f'  {size:>9,}  {path}')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, RuntimeError, OSError, subprocess.CalledProcessError) as error:
        print('FAIL:', error)
        if isinstance(error, subprocess.CalledProcessError):
            print(error.stderr)
        sys.exit(1)
