"""Halve bark map dimensions in a Free Tree GLB. See docs/vegetation.md."""
import io
import json
from pathlib import Path
import struct
import sys

from PIL import Image


def pack(source):
    magic, version, length, size, kind = struct.unpack_from('<4sIII4s', source)
    if (magic, version, length, kind) != (b'glTF', 2, len(source), b'JSON'):
        raise ValueError('Expected GLB 2')
    data = json.loads(source[20:20 + size])
    if len(data['buffers']) != 1 or source[24 + size:28 + size] != b'BIN\0':
        raise ValueError('Expected one embedded buffer')
    bark = {i['bufferView'] for i in data['images'] if i['name'].startswith('bark_') and i['mimeType'] == 'image/jpeg'}
    if not bark:
        raise ValueError('No bark maps')
    binary = bytearray()
    for index, view in enumerate(data['bufferViews']):
        start = 28 + size + view.get('byteOffset', 0)
        body = source[start:start + view['byteLength']]
        if index in bark:
            image = Image.open(io.BytesIO(body))
            out = io.BytesIO()
            image.resize((image.width // 2, image.height // 2), Image.Resampling.LANCZOS).save(
                out, 'JPEG', quality=92, subsampling=0, optimize=True)
            body = out.getvalue()
        view.update(byteOffset=len(binary), byteLength=len(body))
        binary.extend(body)
        binary.extend(b'\0' * (-len(binary) % 4))
    data['buffers'][0]['byteLength'] = len(binary)
    text = json.dumps(data, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    return (struct.pack('<4sIII4s', magic, version, 28 + len(text) + len(binary), len(text), kind)
            + text + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


if __name__ == '__main__':
    src, dest = map(Path, sys.argv[1:])
    dest.write_bytes(pack(src.read_bytes()))
