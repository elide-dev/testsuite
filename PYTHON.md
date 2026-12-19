# Python Coverage Plan

This tracks Python runtime compliance coverage across multiple upstream suites.
CPython 3.12 is the first broad suite; additional Python compatibility suites
can be added here as separate sections as they land.

## CPython 3.12

The first priority is broad pure runtime and standard-library API coverage;
process, network, native-extension, platform, and very large stress tests stay
quarantined until the runtime surface is ready.

### Enabled

- [x] Smoke: `test_builtin`, `test_re`, `test_json`, `test_ast` - 4 modules
- [x] Pure language/object model: `test_bool`, `test_bytes`, `test_tuple`, `test_list`, `test_dict`, `test_set`, `test_slice`, `test_range`, `test_class`, `test_descr`, `test_super`, `test_metaclass`, `test_exceptions`, `test_generators`, `test_yield_from`, `test_fstring`, `test_patma`, `test_scope`, `test_call`, `test_compile`, `test_syntax` - 21 modules
- [x] Core algorithms/containers: `test_collections`, `test_deque`, `test_defaultdict`, `test_heapq`, `test_bisect`, `test_itertools`, `test_functools`, `test_operator`, `test_copy`, `test_copyreg`, `test_enum`, `test_weakref`, `test_weakset` - 13 modules
- [x] Numbers: `test_int`, `test_long`, `test_float`, `test_complex`, `test_math`, `test_cmath`, `test_decimal`, `test_fractions`, `test_statistics`, `test_random`, `test_array`, `test_struct` - 12 modules
- [x] Language leftovers: `test_augassign`, `test_baseexception`, `test_binop`, `test_compare`, `test_contains`, `test_decorators`, `test_dict_version`, `test_dictcomps`, `test_dynamic`, `test_dynamicclassattribute`, `test_enumerate`, `test_eof`, `test_except_star`, `test_exception_group`, `test_exception_hierarchy`, `test_exception_variations`, `test_extcall`, `test_flufl`, `test_format`, `test_funcattrs`, `test_future_stmt`, `test_generator_stop`, `test_genericalias`, `test_genericclass`, `test_genexps`, `test_global`, `test_grammar`, `test_index`, `test_int_literal`, `test_isinstance`, `test_iter`, `test_iterlen`, `test_keyword`, `test_keywordonlyarg`, `test_listcomps`, `test_named_expressions`, `test_numeric_tower`, `test_opcodes`, `test_positional_only_arg`, `test_pow`, `test_print`, `test_property`, `test_raise`, `test_richcmp`, `test_setcomps`, `test_sort`, `test_source_encoding`, `test_string_literals`, `test_subclassinit`, `test_type_aliases`, `test_type_annotations`, `test_type_comments`, `test_type_params`, `test_unary`, `test_unicode_identifiers`, `test_unpack`, `test_unpack_ex`, `test_with` - 58 modules
- [x] Text, Unicode, codecs: `test_string`, `test_textwrap`, `test_unicode`, `test_ucn`, `test_unicodedata`, `test_codecs`, `test_codeccallbacks`, `test_charmapcodec`, `test_multibytecodec`, `test_stringprep`, `test_base64`, `test_binascii`, `test_quopri`, `test_tokenize`, `test_utf8_mode`, `test_utf8source`, `test_univnewlines` - 17 modules
- [x] Pure data formats: `test_csv`, `test_configparser`, `test_tomllib`, `test_plistlib`, `test_marshal`, `test_pickle`, `test_picklebuffer`, `test_pickletools`, `test_html`, `test_htmlparser`, `test_email`, `test_xml_etree`, `test_xml_dom_minicompat`, `test_minidom`, `test_sax`, `test_pulldom`, `test_urlparse`, `test_netrc`, `test_mailcap`, `test_mimetypes`, `test_gettext` - 21 modules
- [x] Import, compile, introspection: `test_importlib`, `test_pkg`, `test_pkgutil`, `test_runpy`, `test_modulefinder`, `test_py_compile`, `test_compileall`, `test_zipimport`, `test_zipimport_support`, `test_linecache`, `test_symtable`, `test_dis`, `test_code`, `test_codeop`, `test_traceback`, `test_pprint`, `test_inspect`, `test_types`, `test_typing`, `test_abc`, `test_context`, `test_contextlib`, `test_contextlib_async`, `test_unittest`, `test_doctest`, `test_pyclbr`, `test_pydoc`, `test_site` - 28 modules
- [x] Low-risk stdlib utilities: `test_argparse`, `test_calendar`, `test_colorsys`, `test_difflib`, `test_fnmatch`, `test_getopt`, `test_graphlib`, `test_ipaddress`, `test_optparse`, `test_queue`, `test_reprlib`, `test_sched`, `test_secrets`, `test_shlex`, `test_userdict`, `test_userlist`, `test_userstring`, `test_uu`, `test_xdrlib` - 19 modules
- [x] Path strings and pure pathlib: `test_ntpath`, `test_pathlib` - 2 modules; concrete filesystem cases are skipped until sandboxed file I/O is enabled
- [x] Hashing and HMAC: `test_hash`, `test_hashlib`, `test_hmac` - 3 modules; subprocess, threaded, big-memory, and file-backed digest cases are skipped
- [x] Pure stdlib metadata/API: `test_abstract_numbers`, `test_dataclasses`, `test_dictviews`, `test_ordered_dict`, `test_module`, `test_structseq`, `test_errno`, `test_stat`, `test_warnings`, `test_strftime`, `test_strptime`, `test_unparse`, `test_tabnanny`, `test_http_cookies`, `test_http_cookiejar`, `test_robotparser` - 16 modules
- [x] Compression: `test_zlib`, `test_gzip`, `test_bz2`, `test_lzma` - 4 modules
- [x] Sandboxed file I/O and archives: `test_genericpath`, `test_posixpath`, `test_glob`, `test_tempfile`, `test_filecmp`, `test_fileinput`, `test_fileutils`, `test_unicode_file`, `test_unicode_file_functions`, `test_zipapp`, `test_zipfile` - 11 modules
- [x] Exploratory full-suite remainder: all other top-level CPython `Lib/test/test_*` modules/packages - 209 modules

Enabled total: 438 CPython test modules.

### Next Domains

- [ ] Classify full-suite failures into harness gaps, expected platform/runtime limitations, and Elide implementation defects.
- [ ] Split the exploratory full-suite remainder into stable permanent groups after ratcheting and quarantine review.

### Historically Quarantined, Now Enabled For Exploration

- [x] Process and multiprocessing: `test_subprocess`, `test_multiprocessing_*`, `test_fork1`, `test_wait3`, `test_wait4`, `test_popen`
- [x] Asyncio subprocess/network-heavy coverage: `test_asyncio/test_subprocess.py`, socket/server/SSL asyncio cases
- [x] Network and TLS: `test_socket`, `test_ssl`, `test_httplib`, `test_httpservers`, `test_urllib*`, `test_xmlrpc*`, mail/news/ftp/telnet suites
- [x] Native/platform surfaces: `test_ctypes`, `test_capi`, `test_readline`, `test_curses`, `test_tkinter`, `test_dbm*`, platform-specific POSIX/Windows/macOS suites
- [x] Stress/perf/crasher/leak suites: `test_bigmem`, `test_bigaddrspace`, `test_crashers`, leakers-adjacent modules, `test_perf_profiler`, `test_longexp`

### Coverage Accounting

- Enabled against top-level CPython `Lib/test` modules/packages in the checkout:
  438 / 438 = 100.0%.

This is a module-count denominator, not a case-count denominator. CPython only
materializes reliable case counts after importing and running each module, and
some modules dynamically skip, generate, or expand tests based on platform,
optional extension modules, locale, filesystem, process, and network support.

## Python Packages Matrix (`python-packages`)

Validates real-world third-party Python packages (`manifests/python-packages.toml`, 45 packages across 4 tiers: `tier1-pure-and-web`, `tier2-core-native`, `tier3-scientific-ml`, `tier4-heavy-ml-and-runtime`) by installing each package into a clean project with `elide uv install` (under `ELIDE_PYTHON_NATIVE_BUILDS=1`) and running a minimal `elide python -c` smoke test.

Run locally against a staged Elide build with the Python build kit:

```bash
bun run --cwd harness src/cli.ts run --suite python-packages --elide-path /path/to/elide --log
# Narrow to one tier or package:
bun run --cwd harness src/cli.ts run --suite python-packages --include "tier1-pure-and-web/*" --elide-path /path/to/elide --log
bun run --cwd harness src/cli.ts run --suite python-packages --filter numpy --elide-path /path/to/elide --log
```

Notes:
- Package versions are intentionally unpinned for now to track current PyPI compatibility; `ELIDE_PYTHON_NATIVE_BUILDS=1` expects Elide's bundled toolchain/build kit (and `SDKROOT` on macOS).
- CI workflow: `.github/workflows/on.python-packages.yml` builds `docker/python-packages.Dockerfile` (Elide + Elide's bundled Python build kit only — no external apt compilers or headers), runs on a daily 09:00 UTC schedule and `workflow_dispatch`, and publishes `packages-matrix.md` to the job summary and artifacts.
- Some packages depend on external system libraries/runtimes (`psycopg` → `libpq`, `h5py` → `hdf5`, `rpy2` → `R`) or are abandoned upstream (`flask-restplus` on modern Werkzeug).

## Future Python Suites

- [ ] PyPy compatibility tests or selected PyPy runtime regressions.
- [x] Python ecosystem package matrix (`python-packages`, `manifests/python-packages.toml`): 45 packages across 4 tiers (`tier1-pure-and-web`, `tier2-core-native`, `tier3-scientific-ml`, `tier4-heavy-ml-and-runtime`) validating `elide uv install` (with `ELIDE_PYTHON_NATIVE_BUILDS=1`) and `elide python` smoke tests.
- [ ] Packaging/import ecosystem tests, such as focused `pip`, `packaging`, or
  `importlib_metadata` slices, once process and filesystem behavior is ready.
