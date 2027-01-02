#!/bin/bash
set -eu
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null || ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 9))'; then
    echo "请先安装 Python 3.9 或更高版本，再重新运行。"
    exit 1
fi

python=".venv/bin/python3"
if [[ ! -x "$python" ]] || ! "$python" -c 'import pptx, PIL, lxml' 2>/dev/null; then
    read -r -p "首次使用需要在当前目录创建 Python 环境并联网安装 python-pptx、Pillow 和 lxml，继续吗？[y/N] " choice
    [[ "$choice" == [yY] ]] || exit 1
    python3 -m venv .venv
    "$python" -m pip install python-pptx==1.0.2 Pillow lxml
fi

"$python" yield-ppt/Build-YieldOverviewPpt.py "$PWD" "$@"
