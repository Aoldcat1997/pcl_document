#!/usr/bin/env python3
"""本地启动 PCL 文档查看入口（Point Cloud Library documentation）。

仓库文档已经是构建好的 HTML（doxygen-api/ 为 Doxygen API 文档，tutorials/、advanced/ 为 Sphinx 教程）。
本脚本用 Python 标准库在 127.0.0.1 上启动静态 HTTP 服务，并打开一个导航首页，
这样 Doxygen / Sphinx 的搜索功能（依赖 HTTP）也能正常工作。

用法:
    python3 serve_docs.py                # 默认端口 8000，自动打开浏览器
    python3 serve_docs.py --port 9000    # 指定起始端口（被占用时自动顺延）
    python3 serve_docs.py --no-browser   # 不自动打开浏览器
"""

from __future__ import annotations

import argparse
import functools
import socket
import sys
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

BASE_DIR = Path(__file__).resolve().parent
DOCS_DIR = BASE_DIR

PORTAL_HTML = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PCL 文档 · 本地入口</title>
<style>
  :root {
    --bg: #f6f7f9;
    --card: #ffffff;
    --ink: #1c2430;
    --muted: #5b6675;
    --accent: #1f6feb;
    --border: #e3e7ec;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #14181f;
      --card: #1c222c;
      --ink: #e8ecf2;
      --muted: #9aa6b5;
      --accent: #6aa8ff;
      --border: #2a323f;
    }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 48px 20px;
    background: var(--bg);
    color: var(--ink);
    font: 15px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
          "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  }
  main { max-width: 760px; margin: 0 auto; }
  h1 { font-size: 26px; margin: 0 0 6px; letter-spacing: -0.01em; }
  .sub { color: var(--muted); margin: 0 0 28px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
  a.card {
    display: block;
    padding: 18px 20px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    color: inherit;
    text-decoration: none;
    transition: border-color .15s, transform .15s, box-shadow .15s;
  }
  a.card:hover {
    border-color: var(--accent);
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(0, 0, 0, .08);
  }
  .card .title { font-weight: 600; font-size: 16px; color: var(--accent); }
  .card .desc { color: var(--muted); font-size: 13px; margin-top: 4px; }
  footer { margin-top: 28px; color: var(--muted); font-size: 12.5px; }
  code {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 1px 5px;
    font-size: 12px;
  }
</style>
</head>
<body>
<main>
  <h1>Point Cloud Library 文档</h1>
  <p class="sub">本地查看入口 · 版本 1.15.1-dev</p>
  <div class="grid">
    <a class="card" href="/doxygen-api/index.html">
      <div class="title">API 文档</div>
      <div class="desc">Doxygen 生成的类与函数参考（首页）</div>
    </a>
    <a class="card" href="/doxygen-api/modules.html">
      <div class="title">模块总览</div>
      <div class="desc">按模块浏览 PCL 各子库</div>
    </a>
    <a class="card" href="/tutorials/index.html">
      <div class="title">教程</div>
      <div class="desc">官方 Tutorials 与使用示例</div>
    </a>
    <a class="card" href="/advanced/index.html">
      <div class="title">进阶文档</div>
      <div class="desc">编译优化、编码规范与高级主题</div>
    </a>
    <a class="card" href="/doxygen-api/changelog.html">
      <div class="title">更新日志</div>
      <div class="desc">版本变更记录</div>
    </a>
    <a class="card" href="/doxygen-api/pages.html">
      <div class="title">相关页面</div>
      <div class="desc">Todo List / Deprecated List</div>
    </a>
    <a class="card" href="/doxygen-api/annotated.html">
      <div class="title">类列表</div>
      <div class="desc">所有类和结构体索引</div>
    </a>
  </div>
  <footer>
    服务运行中，关闭本页不会停止服务；在终端按 <code>Ctrl+C</code> 停止。
  </footer>
</main>
</body>
</html>
"""


class DocsHandler(SimpleHTTPRequestHandler):
    """静态文件处理器：把 `/` 替换为导航首页，其余走 documentation/ 目录。"""

    def do_GET(self) -> None:  # noqa: N802
        path = urlsplit(self.path).path
        if path in ("/", "/__portal.html"):
            body = PORTAL_HTML.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return

        # 为 tutorials/ 与 advanced/ 下的文档页动态注入中英切换脚本（不改动原始 HTML 文件）
        for section, redirect in (("/tutorials/", "index.zh-CN.html"), ("/advanced/", "")):
            if not (path.startswith(section) and path.endswith(".html")):
                continue
            rel = unquote(path[len(section):])
            if "/" in rel or rel == "index.zh-CN.html":
                continue
            page_file = DOCS_DIR / section.strip("/") / rel
            if not page_file.is_file():
                continue
            html = page_file.read_text(encoding="utf-8")
            if "pcl-zh-overlay.js" in html:
                super().do_GET()
                return
            js_flags = f'window.PCL_ZH_PAGE = "{rel}";'
            if redirect:
                js_flags += f' window.PCL_ZH_INDEX_REDIRECT = "{redirect}";'
            snippet = (
                f'<script>{js_flags}</script>\n'
                '<script src="_static/pcl-zh-overlay.js"></script>\n'
            )
            if "</body>" in html:
                html = html.replace("</body>", snippet + "</body>", 1)
                body = html.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                self.wfile.write(body)
                return

        # Doxygen API 文档：注入中文化覆盖层
        if path.startswith("/doxygen-api/") and path.endswith(".html"):
            rel = unquote(path[len("/doxygen-api/"):])
            if "/" not in rel:
                page_file = DOCS_DIR / "doxygen-api" / rel
                if page_file.is_file():
                    html = page_file.read_text(encoding="utf-8", errors="replace")
                    if "pcl-zh-overlay.js" in html:
                        super().do_GET()
                        return
                    snippet = (
                        '<script>window.PCL_ZH_DOXY_PAGE = "' + rel[:-5] + '";</script>\n'
                        '<script src="pcl-zh-overlay.js"></script>\n'
                    )
                    if "</body>" in html:
                        html = html.replace("</body>", snippet + "</body>", 1)
                        body = html.encode("utf-8")
                        self.send_response(200)
                        self.send_header("Content-Type", "text/html; charset=utf-8")
                        self.send_header("Content-Length", str(len(body)))
                        self.send_header("Cache-Control", "no-cache")
                        self.end_headers()
                        self.wfile.write(body)
                        return

        super().do_GET()

    def log_message(self, fmt: str, *args) -> None:  # 保持终端输出安静
        return


def find_free_port(host: str, start: int, attempts: int = 50) -> int:
    for port in range(start, start + attempts):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                sock.bind((host, port))
                return port
            except OSError:
                continue
    raise RuntimeError(f"在 {start}-{start + attempts - 1} 范围内找不到可用端口")


def main() -> int:
    parser = argparse.ArgumentParser(description="启动 PCL 文档本地 HTTP 查看服务")
    parser.add_argument("--host", default="127.0.0.1", help="监听地址（默认 127.0.0.1）")
    parser.add_argument("--port", type=int, default=8000, help="起始端口（默认 8000）")
    parser.add_argument("--no-browser", action="store_true", help="不自动打开浏览器")
    args = parser.parse_args()

    if not (DOCS_DIR / "doxygen-api" / "index.html").is_file():
        print(f"[错误] 未找到文档目录或其入口文件：{DOCS_DIR / 'index.html'}", file=sys.stderr)
        print("请确认 documentation 仓库已克隆到与本脚本相同的目录。", file=sys.stderr)
        return 1

    port = find_free_port(args.host, args.port)
    handler = functools.partial(DocsHandler, directory=str(DOCS_DIR))
    server = ThreadingHTTPServer((args.host, port), handler)

    portal_url = f"http://{args.host}:{port}/"
    print("PCL 文档本地服务已启动：")
    print(f"  导航首页 : {portal_url}")
    print(f"  API 文档 : {portal_url}doxygen-api/index.html")
    print(f"  教程     : {portal_url}tutorials/index.html")
    print("按 Ctrl+C 停止服务。")

    if not args.no_browser:
        threading.Timer(0.3, webbrowser.open, args=(portal_url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n正在停止服务...")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
