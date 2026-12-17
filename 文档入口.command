#!/bin/bash
# 双击（或在终端执行）启动 PCL 文档本地查看服务
cd "$(dirname "$0")" || exit 1
exec python3 serve_docs.py "$@"
