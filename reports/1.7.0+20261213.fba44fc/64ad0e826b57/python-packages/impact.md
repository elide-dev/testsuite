# Impact-ordered failures

## By root-cause signature

### 10 × `[install] error: Failed to build <str>`

distinct messages:
- `[install] error: Failed to build ʼmarkupsafe==3.0.4ʼ`
- `[install] error: Failed to build ʼtornado==6.6.2ʼ`
- `[install] error: Failed to build ʼpillow==13.0.0ʼ`
- `[install] error: Failed to build ʼpyyaml==6.0.5ʼ`
example test: `tier1-pure-and-web/flask`

### 4 × `[install] error: No solution found when resolving dependencies`

distinct messages:
- `[install] error: No solution found when resolving dependencies`
example test: `tier4-heavy-ml-and-runtime/torch`

### 3 × `[install] exited <n>: ninja: build stopped: subcommand failed. | hint: <str> (v2.<n>) was included because <str> (v1.<n>) depends on <str> | hint: Build failure`

distinct messages:
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼscipyʼ (v1.18.1) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼscikit-learnʼ (v1.7.0) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼrupturesʼ (v1.1.10) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
example test: `tier3-scientific-ml/scipy`

### 3 × `[install] exited <n>: ninja: build stopped: subcommand failed. | hint: <str> (v2.<n>) was included because <str> (v3.<n>) depends on <str> | hint: Build failure`

distinct messages:
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼpandasʼ (v3.0.5) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼh5pyʼ (v3.16.0) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼxgboostʼ (v3.4.1) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
example test: `tier2-core-native/pandas`

### 2 × `[install] error: Failed to download and build <str>`

distinct messages:
- `[install] error: Failed to download and build ʼpyarrow==24.0.0ʼ`
- `[install] error: Failed to download and build ʼvllm==0.1.3ʼ`
example test: `tier3-scientific-ml/pyarrow`

### 1 × `[import] ImportError: no pq wrapper available. Attempts made: - couldn<str>c<str>psycopg_c<str>t import psycopg <str> implementation: No module named <str> - co`

distinct messages:
- `[import] ImportError: no pq wrapper available. Attempts made: - couldn't import psycopg 'c' implementation: No module named 'psycopg_c' - couldn't import psycopg 'binary' implementation: No module named 'psycopg_binary' - couldn't import psycopg 'python' implementation`
example test: `tier2-core-native/psycopg`

### 1 × `[import] ModuleNotFoundError: No module named <str>`

distinct messages:
- `[import] ModuleNotFoundError: No module named 'grp'`
example test: `tier1-pure-and-web/gunicorn`

### 1 × `[install] Error: command [<str>, <str>, <str>, <str>, <str>, <str>, <str>] returned non-zero exit status <n>`

distinct messages:
- `[install] Error: command ['maturin', 'pep517', 'build-wheel', '-i', '/opt/elide/bin/elide', '--compatibility', 'off'] returned non-zero exit status 1`
example test: `tier3-scientific-ml/polars`

### 1 × `[install] error: command <str> failed with exit code <n>`

distinct messages:
- `[install] error: command '/tmp/elide-py-pkgs-cache-YpYrTo/builds-v0/.tmpeAWDZs/bin/cmake' failed with exit code 1`
example test: `tier4-heavy-ml-and-runtime/keras`

### 1 × `[install] error: Command <str>/opt/elide/lib/llvm/toolchain/libexec/tools/cc<str>-DNDEBUG<str>-D_GNU_SOURCE=<n><str>-fPIC<str>-I.<str>-Iinternal<str>-I/opt/elid`

distinct messages:
- `[install] error: Command '['/opt/elide/lib/llvm/toolchain/libexec/tools/cc', '-DNDEBUG', '-D_GNU_SOURCE=1', '-fPIC', '-I.', '-Iinternal', '-I/opt/elide/lib/resources/python/python-home/lib/graalpy25.6/include', '-I/opt/elide/lib/resources/python/python-home/include/pyth`
example test: `tier2-core-native/mypy`

### 1 × `[install] exited <n>: [<n>/<n>] Compiling Cython source numpy/random/_generator.pyx | ninja: build stopped: subcommand failed. | hint: Build failures usually in`

distinct messages:
- `[install] exited 1: [280/479] Compiling Cython source numpy/random/_generator.pyx | ninja: build stopped: subcommand failed. | hint: Build failures usually indicate a problem with the package or the build environment`
example test: `tier2-core-native/numpy`

### 1 × `[install] exited <n>: ninja: build stopped: subcommand failed. | hint: <str> (v2.<n>) was included because <str> (v4.<n>) depends on <str> | hint: Build failure`

distinct messages:
- `[install] exited 1: ninja: build stopped: subcommand failed. | hint: ʼnumpyʼ (v2.4.4) was included because ʼlightgbmʼ (v4.7.0) depends on ʼnumpyʼ | hint: Build failures usually indicate a problem with the package or the build environment`
example test: `tier3-scientific-ml/lightgbm`
