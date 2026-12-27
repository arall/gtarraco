"""Where the key of ElevenLabs comes from; never from the repository."""
import os
import sys


def key():
    path = os.path.expanduser('~/.config/elevenlabs/key')
    k = os.environ.get('ELEVENLABS_API_KEY') or (os.path.exists(path) and open(path).read().strip())
    return k or sys.exit('no key: set ELEVENLABS_API_KEY or write it to ~/.config/elevenlabs/key')
