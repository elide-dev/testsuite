# syntax=docker/dockerfile:1
# Runs the `python-packages` compatibility matrix strictly against Elide and Elide's bundled
# LLVM + Rust Python build kit — no external apt compilers, headers, or host Python are installed.
ARG ELIDE_REF=ghcr.io/elide-dev/elide:nightly
FROM ${ELIDE_REF} AS elide

# node:25-trixie (Debian 13, glibc 2.41) — Elide's binary requires GLIBC >= 2.39.
FROM node:25-trixie
RUN npm install -g bun@1.4.0
RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      xz-utils \
 && rm -rf /var/lib/apt/lists/*

COPY --from=elide /opt/elide /opt/elide
COPY bin/stage-python-build-kit.ts /tmp/stage-python-build-kit.ts
ARG TARGETARCH
RUN set -eu; \
  if [ ! -x /opt/elide/lib/llvm/toolchain/libexec/tools/cc ]; then \
    KIT_INFO="$(bun /tmp/stage-python-build-kit.ts url "${TARGETARCH}")"; \
    KIT_URL="${KIT_INFO%% *}"; \
    KIT_SHA256="${KIT_INFO#* }"; \
    curl -fsSL "${KIT_URL}" -o /tmp/elide-toolchain.tar.xz; \
    echo "${KIT_SHA256}  /tmp/elide-toolchain.tar.xz" | sha256sum -c -; \
    mkdir -p /tmp/elide-toolchain; \
    tar -xJf /tmp/elide-toolchain.tar.xz -C /tmp/elide-toolchain; \
    KIT_DIR="$(find /tmp/elide-toolchain -mindepth 1 -maxdepth 1 -type d | head -n 1)"; \
    bun /tmp/stage-python-build-kit.ts stage "${KIT_DIR}" /opt/elide/lib/llvm/toolchain; \
    rm -rf /tmp/elide-toolchain /tmp/elide-toolchain.tar.xz; \
  fi; \
  rm -f /tmp/stage-python-build-kit.ts; \
  chmod -R a+rX /opt/elide

ENV PATH=/opt/elide/bin:$PATH

WORKDIR /opt/harness
COPY harness/package.json harness/bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY harness/src ./src
RUN chmod -R a+rX /opt/harness

WORKDIR /work
ENTRYPOINT ["bun", "/opt/harness/src/cli.ts"]
