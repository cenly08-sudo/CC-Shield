# Third-party notices

CC Shield application code is licensed under the MIT License in `LICENSE`.
Third-party software retains its own licenses; MIT does not relicense it.

- The Windows EXE embeds the Node.js 22 runtime built for `@yao-pkg/pkg`.
  Node.js and its included components carry the notices reproduced in
  `notices/NODE-LICENSE.txt`. Upstream: https://github.com/nodejs/node.
- `@yao-pkg/pkg` 6.26.1 is an MIT-licensed build tool. Its license is reproduced
  in `notices/PKG-LICENSE.txt`. Upstream: https://github.com/yao-pkg/pkg.
- `rcedit` 5.0.2 is an MIT-licensed build tool used to set Windows product
  metadata. Its notice is in `notices/RCEDIT-LICENSE.txt`.
  Upstream: https://github.com/electron/node-rcedit.
- Build dependencies are pinned in `package-lock.json` and retain the licenses
  in their packages. The build includes application assets and the runtime;
  it does not ship the development `node_modules` directory.
- Network checks invoke the operating system's `curl` executable. CC Shield
  does not redistribute curl. See https://curl.se/docs/copyright.html.
- IP metadata is queried from https://ipwho.is/. This is a separate external
  service and is not covered by the CC Shield software license.

Release assets include this notice, the application license, runtime notices,
and SHA-256 checksums. These documents are also included as EXE package assets.
