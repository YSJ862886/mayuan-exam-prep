#!/usr/bin/env python3
"""Build OS-specific offline distribution packages from dist/."""

from __future__ import annotations

import argparse
import io
import shutil
import tarfile
import time
import zipfile
from pathlib import Path

MAC_COMMAND = """#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DIST_DIR="$ROOT_DIR/dist"

if command -v python3 >/dev/null 2>&1; then
  PORT=$(python3 -c '
import socket
for p in range(8765, 8865):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", p)) != 0:
            print(p)
            break
')
  URL="http://127.0.0.1:${PORT}/"
  echo "正在启动「马原备考通」本地离线服务: $URL"
  echo "按 Ctrl+C 或关闭此终端窗口即可停止服务。"
  (sleep 0.6 && open "$URL") &
  exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$DIST_DIR"
else
  echo "未检测到 python3，直接打开离线单文件 dist/index.html ..."
  open "$DIST_DIR/index.html"
fi
"""

MAC_README = """马原备考通 · macOS 离线版使用说明
====================================

1. 双击「启动软件_Mac.command」即可自动打开浏览器开始使用。
2. 如遇 macOS 安全提示“无法验证开发者”：
   请按住 Control 键点击「启动软件_Mac.command」（或右键），选择「打开」，在弹窗中再点一次「打开」即可。
3. 零依赖方式：也可以直接双击 dist/index.html 在任意浏览器（Safari / Chrome / Edge）中离线打开。
"""

WIN_BAT = (
    "@echo off\r\n"
    "chcp 65001 >nul\r\n"
    "setlocal\r\n"
    'set "ROOT_DIR=%~dp0"\r\n'
    'set "DIST_DIR=%ROOT_DIR%dist"\r\n'
    "\r\n"
    "where python >nul 2>nul\r\n"
    "if %errorlevel%==0 (\r\n"
    "  echo 正在启动「马原备考通」本地离线服务 http://127.0.0.1:8765/ ...\r\n"
    '  start "" "http://127.0.0.1:8765/"\r\n'
    '  python -m http.server 8765 --bind 127.0.0.1 --directory "%DIST_DIR%"\r\n'
    "  goto :eof\r\n"
    ")\r\n"
    "\r\n"
    "where py >nul 2>nul\r\n"
    "if %errorlevel%==0 (\r\n"
    "  echo 正在启动「马原备考通」本地离线服务 http://127.0.0.1:8765/ ...\r\n"
    '  start "" "http://127.0.0.1:8765/"\r\n'
    '  py -3 -m http.server 8765 --bind 127.0.0.1 --directory "%DIST_DIR%"\r\n'
    "  goto :eof\r\n"
    ")\r\n"
    "\r\n"
    "echo 未检测到 Python，直接打开离线单文件 dist\\index.html ...\r\n"
    'start "" "%DIST_DIR%\\index.html"\r\n'
)

WIN_README = (
    "马原备考通 · Windows 离线版使用说明\r\n"
    "======================================\r\n\r\n"
    "1. 解压压缩包后，双击「启动软件_Windows.bat」即可自动打开浏览器使用。\r\n"
    "2. 若 Windows Defender SmartScreen 弹出提示，点击「更多信息」->「仍要运行」即可。\r\n"
    "3. 零依赖方式：也可以直接双击 dist\\index.html 用 Edge / Chrome 离线打开。\r\n"
)

LINUX_SH = """#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DIST_DIR="$ROOT_DIR/dist"

if command -v python3 >/dev/null 2>&1; then
  PORT=$(python3 -c '
import socket
for p in range(8765, 8865):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", p)) != 0:
            print(p)
            break
')
  URL="http://127.0.0.1:${PORT}/"
  echo "正在启动「马原备考通」本地离线服务: $URL"
  echo "按 Ctrl+C 即可停止服务。"
  if command -v xdg-open >/dev/null 2>&1; then
    (sleep 0.6 && xdg-open "$URL") &
  fi
  exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$DIST_DIR"
else
  echo "未检测到 python3，请直接用浏览器打开: $DIST_DIR/index.html"
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$DIST_DIR/index.html"
  fi
fi
"""

LINUX_README = """马原备考通 · Linux 离线版使用说明
===================================

1. 解压后运行 ./start.sh（如无执行权限可先运行 chmod +x start.sh）。
2. 也可直接用 Chrome / Firefox 打开 dist/index.html 离线使用。
"""


def add_zip_bytes(zf: zipfile.ZipFile, arcname: str, data: bytes, mode: int, now_tt: tuple[int, ...]) -> None:
    zi = zipfile.ZipInfo(arcname, date_time=now_tt[:6])
    zi.create_system = 3
    zi.external_attr = (0o100000 | mode) << 16
    zf.writestr(zi, data, compress_type=zipfile.ZIP_DEFLATED)


def package_release(dist_dir: Path, out_dir: Path, version: str) -> None:
    if not (dist_dir / "index.html").is_file():
        raise FileNotFoundError(f"未找到 {dist_dir / 'index.html'}，请先运行 npm run build")

    out_dir.mkdir(parents=True, exist_ok=True)
    now_tt = time.localtime()
    dist_files = sorted(p for p in dist_dir.rglob("*") if p.is_file())

    # 1. macOS zip
    mac_zip = out_dir / f"mayuan-exam-prep-macos-{version}.zip"
    with zipfile.ZipFile(mac_zip, "w") as zf:
        add_zip_bytes(zf, "马原备考通-macOS/启动软件_Mac.command", MAC_COMMAND.encode("utf-8"), 0o755, now_tt)
        add_zip_bytes(zf, "马原备考通-macOS/使用说明.txt", MAC_README.encode("utf-8"), 0o644, now_tt)
        for p in dist_files:
            rel = p.relative_to(dist_dir).as_posix()
            add_zip_bytes(zf, f"马原备考通-macOS/dist/{rel}", p.read_bytes(), 0o644, now_tt)

    # 2. Windows zip
    win_zip = out_dir / f"mayuan-exam-prep-windows-{version}.zip"
    with zipfile.ZipFile(win_zip, "w") as zf:
        add_zip_bytes(zf, "马原备考通-Windows/启动软件_Windows.bat", WIN_BAT.encode("utf-8"), 0o755, now_tt)
        add_zip_bytes(zf, "马原备考通-Windows/使用说明.txt", WIN_README.encode("utf-8"), 0o644, now_tt)
        for p in dist_files:
            rel = p.relative_to(dist_dir).as_posix()
            add_zip_bytes(zf, f"马原备考通-Windows/dist/{rel}", p.read_bytes(), 0o644, now_tt)

    # 3. Linux tar.gz
    linux_tgz = out_dir / f"mayuan-exam-prep-linux-{version}.tar.gz"
    with tarfile.open(linux_tgz, "w:gz") as tf:
        def add_tar(arcname: str, data: bytes, mode: int) -> None:
            ti = tarfile.TarInfo(arcname)
            ti.size = len(data)
            ti.mode = mode
            ti.mtime = int(time.time())
            tf.addfile(ti, io.BytesIO(data))

        add_tar("马原备考通-Linux/start.sh", LINUX_SH.encode("utf-8"), 0o755)
        add_tar("马原备考通-Linux/使用说明.txt", LINUX_README.encode("utf-8"), 0o644)
        for p in dist_files:
            rel = p.relative_to(dist_dir).as_posix()
            add_tar(f"马原备考通-Linux/dist/{rel}", p.read_bytes(), 0o644)

    # 4. Single-file HTML
    single_html = out_dir / f"mayuan-exam-prep-offline-singlefile-{version}.html"
    shutil.copy2(dist_dir / "index.html", single_html)

    for artifact in (mac_zip, win_zip, linux_tgz, single_html):
        print(f"Generated: {artifact.name} ({artifact.stat().st_size} bytes)")


def main() -> int:
    parser = argparse.ArgumentParser(description="Package OS-specific release artifacts")
    parser.add_argument("--dist-dir", type=Path, default=Path("dist"))
    parser.add_argument("--out-dir", type=Path, default=Path("release-out"))
    parser.add_argument("--version", type=str, required=True)
    args = parser.parse_args()
    package_release(args.dist_dir, args.out_dir, args.version)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
