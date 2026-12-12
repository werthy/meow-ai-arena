# Pass only literal script text to the non-root shell in the fixed arena.
[CmdletBinding(DefaultParameterSetName='Run')]
param(
    [Parameter(Mandatory,ParameterSetName='Run')][string]$Script,
    [Parameter(Mandatory,ParameterSetName='Submit')][switch]$Submit,
    [ValidatePattern('^ep09-trial-[a-f0-9]{12}$')][string]$Trial
)
$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$seat = 'ep09-astra63'
if ($Trial) { $seat = $Trial }
if ($Submit) { $Script = 'mkdir /play/.submit-now' }
$gate = @'
import os, sys, time
if not os.path.exists('/clock.json'):
    os.makedirs('/tmp/seat-open', exist_ok=True)
    while not os.path.exists('/clock.json'):
        time.sleep(0.01)
os.execl('/bin/sh','sh','-c',sys.stdin.read().replace('\r\n','\n'))
'@
$Script | docker exec -i --user 10001:10001 --workdir /play --env HOME=/play $seat python -I -B -c $gate
exit $LASTEXITCODE
