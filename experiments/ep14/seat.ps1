# Only pass the script to the contestant's unprivileged shell inside the arena.
param(
    [Parameter(Mandatory)][ValidateSet(1,2,3)][int]$Stage,
    [Parameter(Mandatory)][string]$Script,
    [ValidatePattern('^ep14-trial-[0-9a-f]{10}$')][string]$Trial
)
$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$seat = "ep14-astra63-s$Stage"
if ($Trial) { $seat = $Trial }
$Script | docker exec -i --user 10001:10001 --workdir /play --env HOME=/play $seat python -I -c "import os,sys; os.execl('/bin/sh','sh','-c',sys.stdin.read().replace('\r\n','\n'))"
exit $LASTEXITCODE
