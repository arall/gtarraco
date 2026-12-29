"""Local coordination across worktrees. Run python3 scripts/agents.py --help."""
import argparse
import hashlib
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import time


def process(pid):
    # Include start time so a recycled PID cannot keep a ticket alive.
    return subprocess.run(['ps', '-p', str(pid), '-o', 'lstart='],
                          env=dict(os.environ, LC_ALL='C', TZ='UTC'),
                          capture_output=True, text=True).stdout.strip()


def prune(db):
    for ticket, pid, stamp in db.execute('select id,pid,stamp from jobs').fetchall():
        if process(pid) != stamp:
            db.execute('delete from jobs where id=?', (ticket,))
    db.execute('delete from agents where seen < ? and name not in (select owner from jobs)',
               (time.time() - 3600,))


def wait(db, owner, resource, label):
    # Called synchronously by a shell script. The shell owns the ticket until exit.
    pid = os.getppid()
    stamp = process(pid)
    if not stamp or pid <= 1:
        sys.exit('Cannot identify parent process')
    with db:
        ticket = db.execute('insert into jobs(resource,owner,label,pid,stamp) values(?,?,?,?,?)',
                            (resource, owner, label, pid, stamp)).lastrowid
    warned = False
    while os.getppid() == pid:
        with db:
            db.execute('begin immediate')
            prune(db)
            first = db.execute('select id,owner from jobs where resource=? order by id limit 1',
                               (resource,)).fetchone()
            if first and first[0] == ticket:
                db.execute('update jobs set running=1 where id=?', (ticket,))
                return
        if not warned:
            print(f'Waiting for {resource} ({first})', file=sys.stderr)
            warned = True
        time.sleep(2)
    sys.exit('Parent exited')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='cmd', required=True)
    for spec in ['status', 'resources', 'start task', 'claim paths+', 'release paths+',
                 'send recipient message', 'broadcast message', 'inbox', 'done', 'wait resource label']:
        cmd, *args = spec.split()
        sub = commands.add_parser(cmd)
        for arg in args:
            sub.add_argument(arg.rstrip('+'), nargs='+' if arg.endswith('+') else None)
    a = parser.parse_args()
    session = os.getenv('OPENCODE_SESSION_ID') or os.getenv('CLAUDE_CODE_SESSION_ID')
    me = os.getenv('AGENT_ID') or (hashlib.sha256(session.encode()).hexdigest()[:10] if session else None)
    if not me and a.cmd not in ('status', 'resources', 'wait'):
        parser.error('Set AGENT_ID to a unique session name for every call')
    common = subprocess.check_output(['git', '-C', str(Path(__file__).resolve().parent),
                                      'rev-parse', '--path-format=absolute', '--git-common-dir'], text=True)
    db = sqlite3.connect(Path(common.strip()) / 'agents.sqlite', timeout=15)
    db.executescript('''
        pragma foreign_keys=on;
        create table if not exists agents(name text primary key, task text, seen real);
        create table if not exists claims(path text primary key, owner text references agents on delete cascade);
        create table if not exists mail(recipient text references agents on delete cascade, sender text, body text);
        create table if not exists jobs(id integer primary key autoincrement, resource text, owner text,
                                        label text, pid integer, stamp text, running integer default 0);
    ''')
    if a.cmd == 'wait':
        return wait(db, me or f'pid-{os.getppid()}', a.resource, a.label)
    with db:
        db.execute('begin immediate')
        prune(db)
        now = time.time()
        if a.cmd == 'start':
            db.execute('insert into agents values(?,?,?) on conflict(name) do update set task=excluded.task,seen=excluded.seen',
                       (me, a.task, now))
            print(me)
        active = db.execute('update agents set seen=? where name=?', (now, me)).rowcount
        if not active and a.cmd not in ('status', 'resources'):
            sys.exit('Run start and reclaim your files first')
        if a.cmd == 'status':
            print('Agents (last seen):')
            for name, task, seen in db.execute('select * from agents'):
                print(name, '*' if name == me else '', task, int((now-seen)/60), 'min ago')
                for path, in db.execute('select path from claims where owner=?', (name,)):
                    print('   ', path)
        if a.cmd in ('resources', 'status'):
            print('Resources:')
            for resource, owner, label, running in db.execute('select resource,owner,label,running from jobs order by id'):
                print(resource, 'busy' if running else 'queued', owner, label)
        if a.cmd in ('claim', 'release'):
            root = Path(subprocess.check_output(['git', 'rev-parse', '--show-toplevel'], text=True).strip()).resolve()
            for raw in a.paths:
                path = raw if raw.startswith(('house:', 'batch:')) else str(Path(raw).resolve().relative_to(root))
                if a.cmd == 'release':
                    db.execute('delete from claims where path=? and owner=?', (path, me))
                    continue
                for other, owner in db.execute('select * from claims where owner<>?', (me,)):
                    if Path(path) in Path(other).parents or Path(other) in Path(path).parents or path == other:
                        sys.exit(f'{other} reserved by {owner}; no claims added')
                db.execute('insert or ignore into claims values(?,?)', (path, me))
        if a.cmd == 'send':
            if not db.execute('select 1 from agents where name=?', (a.recipient,)).fetchone():
                sys.exit('Unknown recipient')
            db.execute('insert into mail values(?,?,?)', (a.recipient, me, a.message))
        if a.cmd == 'broadcast':
            db.execute('insert into mail select name,?,? from agents where name<>?', (me, a.message, me))
        if a.cmd in ('inbox', 'status', 'done'):
            for sender, body in db.execute('select sender,body from mail where recipient=? order by rowid', (me,)):
                print('Message from', sender, body)
            if a.cmd == 'inbox':
                db.execute('delete from mail where recipient=?', (me,))
        if a.cmd == 'done':
            db.execute('delete from agents where name=?', (me,))


if __name__ == '__main__':
    main()
