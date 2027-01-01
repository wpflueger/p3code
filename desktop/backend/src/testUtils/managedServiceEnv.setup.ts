// Agents inside a managed P3 service inherit its home and launcher context; CI has neither.
for (const name of ["P3CODE_HOME", "P3_BOOT_SERVICE_UNIT", "P3_SERVICE_LAUNCHER_CONTEXT"]) {
  delete process.env[name];
}
