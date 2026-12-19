# python-packages — `1.7.0+20261213.fba44fc`

- Image digest: `64ad0e826b579d36676ab74ad3e6b838e706e3be8a62a0b402b8c2236efcda8a`
- Suite version: `unknown`
- Ran: 2026-12-19T23:00:03.896Z → 2026-12-19T23:09:46.694Z

## Summary

![Pass-rate chart](./pass-rate.svg)

**Pass rate: 16/45 (35.56%)** — overall, over all tests including skipped/suppressed

**vs expectations: 45/45 (100.00%)** — tests at or above the baseline (only regressions count against it)

| pass | fail | error | skip | regressions | new passes |
|---:|---:|---:|---:|---:|---:|
| 16 | 29 | 0 | 0 | 0 | 0 |

## Observed cases (45)

- `tier1-pure-and-web/pypika` — pass
- `tier1-pure-and-web/sqlglot` — pass
- `tier1-pure-and-web/requests` — pass
- `tier1-pure-and-web/httpx` — pass
- `tier1-pure-and-web/flask` — fail — [install] error: Failed to build `markupsafe==3.0.4`
- `tier1-pure-and-web/gunicorn` — fail — [import] ModuleNotFoundError: No module named 'grp'
- `tier1-pure-and-web/pytest` — pass
- `tier1-pure-and-web/pytest-cov` — pass
- `tier1-pure-and-web/boto3` — pass
- `tier1-pure-and-web/netflix-spectator-py` — pass
- `tier1-pure-and-web/rq` — pass
- `tier1-pure-and-web/celery` — pass
- `tier1-pure-and-web/plotly` — pass
- `tier1-pure-and-web/metaflow` — pass
- `tier1-pure-and-web/papermill` — fail — [install] error: Failed to build `tornado==6.6.2`
- `tier1-pure-and-web/scrapbook` — fail — [install] error: Failed to build `tornado==6.6.2`
- `tier1-pure-and-web/alembic` — fail — [install] error: Failed to build `markupsafe==3.0.4`
- `tier1-pure-and-web/flask-restplus` — fail — [install] error: Failed to build `markupsafe==3.0.4`
- `tier2-core-native/pydantic` — pass
- `tier2-core-native/fastapi` — pass
- `tier2-core-native/sqlalchemy` — pass
- `tier2-core-native/psycopg` — fail — [import] ImportError: no pq wrapper available. Attempts made: - couldn't import psycopg 'c' implementation: No module named 'psycopg_c' - couldn't import psycopg 'binary' implementation: No module named 'psycopg_binary' - couldn't import psycopg 'python' implementation
- `tier2-core-native/numpy` — fail — [install] exited 1: [280/479] Compiling Cython source numpy/random/_generator.pyx | ninja: build stopped: subcommand failed. | hint: Build failures usually indicate a problem with the package or the build environment
- `tier2-core-native/pandas` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `pandas` (v3.0.5) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier2-core-native/matplotlib` — fail — [install] error: Failed to build `pillow==13.0.0`
- `tier2-core-native/mypy` — fail — [install] error: Command '['/opt/elide/lib/llvm/toolchain/libexec/tools/cc', '-DNDEBUG', '-D_GNU_SOURCE=1', '-fPIC', '-I.', '-Iinternal', '-I/opt/elide/lib/resources/python/python-home/lib/graalpy25.6/include', '-I/opt/elide/lib/resources/python/python-home/include/pyth
- `tier2-core-native/ruff` — pass
- `tier3-scientific-ml/scipy` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `scipy` (v1.18.1) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/scikit-learn` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `scikit-learn` (v1.7.0) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/scikit-image` — fail — [install] error: Failed to build `pillow==13.0.0`
- `tier3-scientific-ml/polars` — fail — [install] Error: command ['maturin', 'pep517', 'build-wheel', '-i', '/opt/elide/bin/elide', '--compatibility', 'off'] returned non-zero exit status 1
- `tier3-scientific-ml/pyarrow` — fail — [install] error: Failed to download and build `pyarrow==24.0.0`
- `tier3-scientific-ml/h5py` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `h5py` (v3.16.0) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/ruptures` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `ruptures` (v1.1.10) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/lightgbm` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `lightgbm` (v4.7.0) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/xgboost` — fail — [install] exited 1: ninja: build stopped: subcommand failed. | hint: `numpy` (v2.4.4) was included because `xgboost` (v3.4.1) depends on `numpy` | hint: Build failures usually indicate a problem with the package or the build environment
- `tier3-scientific-ml/cvxpy` — fail — [install] error: Failed to build `markupsafe==3.0.4`
- `tier3-scientific-ml/transformers` — fail — [install] error: Failed to build `pyyaml==6.0.5`
- `tier4-heavy-ml-and-runtime/torch` — fail — [install] error: No solution found when resolving dependencies
- `tier4-heavy-ml-and-runtime/tensorflow` — fail — [install] error: No solution found when resolving dependencies
- `tier4-heavy-ml-and-runtime/keras` — fail — [install] error: command '/tmp/elide-py-pkgs-cache-YpYrTo/builds-v0/.tmpeAWDZs/bin/cmake' failed with exit code 1
- `tier4-heavy-ml-and-runtime/ray` — fail — [install] error: No solution found when resolving dependencies
- `tier4-heavy-ml-and-runtime/vllm` — fail — [install] error: Failed to download and build `vllm==0.1.3`
- `tier4-heavy-ml-and-runtime/verl` — fail — [install] error: No solution found when resolving dependencies
- `tier4-heavy-ml-and-runtime/rpy2` — fail — [install] error: Failed to build `markupsafe==3.0.4`
