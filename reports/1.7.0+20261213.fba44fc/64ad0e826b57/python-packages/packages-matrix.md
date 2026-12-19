# Python Package Compatibility Matrix

**16 / 45 passing (35.6%)** — 16 working · 29 failing

## Summary by Tier

| Tier | Working | Failing | Total | Pass Rate |
|---|---:|---:|---:|---:|
| Tier 1: Pure Python & Web | 12 | 6 | 18 | 66.7% |
| Tier 2: Core Native | 4 | 5 | 9 | 44.4% |
| Tier 3: Scientific & ML | 0 | 11 | 11 | 0.0% |
| Tier 4: Heavy ML & Runtimes | 0 | 7 | 7 | 0.0% |
| **Total** | **16** | **29** | **45** | **35.6%** |

## ✅ Working (16)

| Package | Tier | Source Build | Native Ext | Time |
|---|---|---:|---:|---:|
| `pypika` | Tier 1: Pure Python & Web | no | 0 | 0.6s |
| `sqlglot` | Tier 1: Pure Python & Web | no | 0 | 2.0s |
| `requests` | Tier 1: Pure Python & Web | no | 0 | 1.5s |
| `httpx` | Tier 1: Pure Python & Web | no | 0 | 1.3s |
| `pytest` | Tier 1: Pure Python & Web | no | 0 | 2.1s |
| `pytest-cov` | Tier 1: Pure Python & Web | no | 0 | 2.1s |
| `boto3` | Tier 1: Pure Python & Web | no | 0 | 3.2s |
| `netflix-spectator-py` | Tier 1: Pure Python & Web | no | 0 | 0.6s |
| `rq` | Tier 1: Pure Python & Web | no | 0 | 2.4s |
| `celery` | Tier 1: Pure Python & Web | no | 0 | 2.4s |
| `plotly` | Tier 1: Pure Python & Web | no | 0 | 6.8s |
| `metaflow` | Tier 1: Pure Python & Web | no | 0 | 2.6s |
| `pydantic` | Tier 2: Core Native | no | 1 | 2.1s |
| `fastapi` | Tier 2: Core Native | no | 1 | 2.7s |
| `sqlalchemy` | Tier 2: Core Native | no | 0 | 2.2s |
| `ruff` | Tier 2: Core Native | no | 0 | 1.0s |

## ❌ Failing (29)

| Package | Tier | Stage | Time | Reason |
|---|---|---|---:|---|
| `flask` | Tier 1: Pure Python & Web | `install` | 10.1s | Failed to build `markupsafe==3.0.4` |
| `gunicorn` | Tier 1: Pure Python & Web | `import` | 5.4s | ModuleNotFoundError: No module named 'grp' |
| `papermill` | Tier 1: Pure Python & Web | `install` | 5.6s | Failed to build `tornado==6.6.2` |
| `scrapbook` | Tier 1: Pure Python & Web | `install` | 5.3s | Failed to build `tornado==6.6.2` |
| `alembic` | Tier 1: Pure Python & Web | `install` | 4.3s | Failed to build `markupsafe==3.0.4` |
| `flask-restplus` | Tier 1: Pure Python & Web | `install` | 3.8s | Failed to build `markupsafe==3.0.4` |
| `psycopg` | Tier 2: Core Native | `import` | 0.8s | ImportError: no pq wrapper available. Attempts made: - couldn't import psycopg 'c' implementation: No module named 'psycopg_c' - couldn't i… |
| `numpy` | Tier 2: Core Native | `install` | 50.3s | [280/479] Compiling Cython source numpy/random/_generator.pyx \| ninja: build stopped: subcommand failed. |
| `pandas` | Tier 2: Core Native | `install` | 47.4s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `matplotlib` | Tier 2: Core Native | `install` | 8.6s | Failed to build `pillow==13.0.0` |
| `mypy` | Tier 2: Core Native | `install` | 6.9s | Command '['/opt/elide/lib/llvm/toolchain/libexec/tools/cc', '-DNDEBUG', '-D_GNU_SOURCE=1', '-fPIC', '-I.', '-Iinternal', '-I/opt/elide/lib/… |
| `scipy` | Tier 3: Scientific & ML | `install` | 48.0s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `scikit-learn` | Tier 3: Scientific & ML | `install` | 69.1s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `scikit-image` | Tier 3: Scientific & ML | `install` | 5.3s | Failed to build `pillow==13.0.0` |
| `polars` | Tier 3: Scientific & ML | `install` | 36.7s | command ['maturin', 'pep517', 'build-wheel', '-i', '/opt/elide/bin/elide', '--compatibility', 'off'] returned non-zero exit status 1 |
| `pyarrow` | Tier 3: Scientific & ML | `install` | 6.1s | Failed to download and build `pyarrow==24.0.0` |
| `h5py` | Tier 3: Scientific & ML | `install` | 48.2s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `ruptures` | Tier 3: Scientific & ML | `install` | 48.2s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `lightgbm` | Tier 3: Scientific & ML | `install` | 47.3s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `xgboost` | Tier 3: Scientific & ML | `install` | 47.4s | Failed building dependency `numpy==2.4.4` (ninja: build stopped) |
| `cvxpy` | Tier 3: Scientific & ML | `install` | 6.2s | Failed to build `markupsafe==3.0.4` |
| `transformers` | Tier 3: Scientific & ML | `install` | 6.9s | Failed to build `pyyaml==6.0.5` |
| `torch` | Tier 4: Heavy ML & Runtimes | `install` | 0.3s | No solution found when resolving dependencies |
| `tensorflow` | Tier 4: Heavy ML & Runtimes | `install` | 0.3s | No solution found when resolving dependencies |
| `keras` | Tier 4: Heavy ML & Runtimes | `install` | 8.2s | command '/tmp/elide-py-pkgs-cache-YpYrTo/builds-v0/.tmpeAWDZs/bin/cmake' failed with exit code 1 |
| `ray` | Tier 4: Heavy ML & Runtimes | `install` | 0.3s | No solution found when resolving dependencies |
| `vllm` | Tier 4: Heavy ML & Runtimes | `install` | 9.2s | Failed to download and build `vllm==0.1.3` |
| `verl` | Tier 4: Heavy ML & Runtimes | `install` | 4.0s | No solution found when resolving dependencies |
| `rpy2` | Tier 4: Heavy ML & Runtimes | `install` | 3.9s | Failed to build `markupsafe==3.0.4` |
