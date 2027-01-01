The MP3 encoder behind "Export MP3" on Song Spectra's main page (src/mp3.js). None of this is Song Spectra's own code.

  mp3.wasm                   LAME 3.100, the MP3 encoder, compiled to WebAssembly.
                             LAME is under the GNU Library General Public License, version 2 or later: COPYING-LAME.txt.
                             Its source: https://lame.sourceforge.io/ (https://sourceforge.net/projects/lame/files/lame/3.100/)
  WasmMediaEncoder.min.js    The small script that runs it, from wasm-media-encoders 0.7.0 by arseneyr,
                             under the MIT licence: LICENSE-wasm-media-encoders.txt.
                             https://github.com/arseneyr/wasm-media-encoders, which also holds how mp3.wasm is built from LAME.

Both files are as published in the npm package wasm-media-encoders 0.7.0 (dist/umd/WasmMediaEncoder.min.js and wasm/mp3.wasm), unchanged:
  https://registry.npmjs.org/wasm-media-encoders/-/wasm-media-encoders-0.7.0.tgz
  sha512-Sp4wUasgxOK/IFfNhpon6LQQgYGwtpxyV4isjGIe1rvhnJL3w2KYr4f+CdqDNtGPDcgCDRY+uBanVfSx6Si0WQ==

They are kept apart from Song Spectra's code and fetched only when an MP3 is asked for, so LAME can be swapped for another build of it:
put another mp3.wasm and its script here.

Song Spectra calls createEncoder with the mp3.wasm in this folder. The script's createMp3Encoder and createOggEncoder, which would fetch
from unpkg.com, are never called.
