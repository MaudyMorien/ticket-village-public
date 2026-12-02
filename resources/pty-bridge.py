#!/usr/bin/env python3
"""Runs a command in a pseudo-terminal and bridges it to plain pipes.

stdin  -> keystrokes for the terminal
stdout <- everything the terminal prints
fd 3   -> control messages, one JSON object per line: {"cols": 120, "rows": 32}

Usage: pty-bridge.py <cols> <rows> -- <command> [args...]
"""
import fcntl
import json
import os
import pty
import select
import signal
import struct
import sys
import termios

cols, rows = int(sys.argv[1]), int(sys.argv[2])
argv = sys.argv[4:]

pid, master = pty.fork()
if pid == 0:
    os.execvp(argv[0], argv)


def set_size(c, r):
    fcntl.ioctl(master, termios.TIOCSWINSZ, struct.pack('HHHH', r, c, 0, 0))


def write_all(fd, data):
    while data:
        written = os.write(fd, data)
        data = data[written:]


def stop(*_):
    try:
        os.kill(pid, signal.SIGHUP)
    except ProcessLookupError:
        pass
    sys.exit(0)


signal.signal(signal.SIGTERM, stop)
set_size(cols, rows)

CONTROL = 3
watch = [master, 0, CONTROL]
control_buffer = b''
while True:
    try:
        ready, _, _ = select.select(watch, [], [])
    except InterruptedError:
        continue
    if master in ready:
        try:
            data = os.read(master, 65536)
        except OSError:
            data = b''
        if not data:
            break
        write_all(1, data)
    if 0 in ready:
        data = os.read(0, 65536)
        if data:
            write_all(master, data)
        else:
            watch.remove(0)
    if CONTROL in ready:
        data = os.read(CONTROL, 4096)
        if not data:
            watch.remove(CONTROL)
            continue
        control_buffer += data
        while b'\n' in control_buffer:
            line, control_buffer = control_buffer.split(b'\n', 1)
            try:
                message = json.loads(line)
                set_size(int(message['cols']), int(message['rows']))
                os.kill(pid, signal.SIGWINCH)
            except Exception:
                pass

_, status = os.waitpid(pid, 0)
sys.exit(os.waitstatus_to_exitcode(status))
