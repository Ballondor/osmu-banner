# osmu_helper.ps1  (v2.6 · 배너 자동화 도우미)
# v2.6: 대시보드 [파일 넣기]로 고른 PSD를 받아 대표 PSD 폴더에 저장 (/upload)
# v2.4: 대표 PSD 폴더를 osmu_config.txt 의 psd_dir= 로 따로 지정 (예: 구글 드라이브 폴더). 결과(variations/psd·export·preview)도 그 폴더에 생김
#       비워 두면 예전처럼 TestA 폴더. 진행 상황·기록·작업 파일은 계속 TestA 에 둠
# v2.2: -Quiet (창 없이 실행, 이미 켜져 있으면 조용히 끝남, 기록은 variations\osmu_helper_log.txt), 웹에서 끄기(/quit)
# v2.1: 대표 PSD 목록(/psds), 폴더 열기(/open), 리포트 보기(/report) 추가
# 켜 두면 두 가지 길로 대시보드 작업을 받아 포토샵에 넘겨요.
#   1) 웹 대시보드(https://osmu-banner.web.app)가 이 PC의 http://localhost:47615 로 직접 보냄  ← v2.0 새 기능
#   2) 예전처럼 다운로드 폴더에 저장된 osmu_plan_*.txt / osmu_confirm_*.txt 를 지켜봄 (로컬 b_dashboard.html 용)
# 진행 상황은 variations/osmu_status.js, 결과 목록은 variations/osmu_review_data.js 를 그대로 씀 (osmu_auto.jsx, resize_from_pc_v1.0.jsx 는 v1.0 그대로)
# 이 파일은 TestA(대표 PSD가 있는 폴더)에 두고 osmu_helper_start.bat 로 켜요. 창을 닫으면 꺼져요.
# 보안: 127.0.0.1(이 PC)에서만 받고, 허용한 대시보드 주소(Origin)와 Host 가 맞는 요청만 처리해요.
param([int]$Port = 47615, [switch]$NoDownloads, [switch]$Quiet)
$ErrorActionPreference = 'Continue'
$here = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$VERSION = '2.6'

# 대표 PSD 폴더: osmu_config.txt 의 psd_dir= (없거나 비면 TestA). %USERPROFILE% 같은 환경 변수, TestA 기준 상대 경로도 돼요.
# psd_dir 를 여러 줄 쓰면 이 PC에 실제로 있는 첫 폴더를 써요 (PC마다 경로가 다를 때). 하나도 없으면 첫 줄 경로로 알려 줘요.
$pdir = $here; $pdirSet = $false
$cands = @()
$cfg = Join-Path $here 'osmu_config.txt'
if (Test-Path -LiteralPath $cfg) {
  foreach ($line in [IO.File]::ReadAllLines($cfg, $utf8)) {
    $line = $line.TrimStart([char]0xFEFF).Trim()
    if ($line -match '^psd_dir\s*=\s*(.+)$') {
      $v = [Environment]::ExpandEnvironmentVariables($Matches[1].Trim().Trim('"'))
      if ($v) {
        if (-not [IO.Path]::IsPathRooted($v)) { $v = Join-Path $here $v }
        $cands += $v.TrimEnd('\', '/')
      }
    }
  }
}
if ($cands.Count) {
  $pdirSet = $true
  $pdir = $cands[0]
  foreach ($c in $cands) { if (Test-Path -LiteralPath $c -PathType Container) { $pdir = $c; break } }
}
function Pdir-Ok { Test-Path -LiteralPath $pdir -PathType Container }
$rdir = [IO.Path]::Combine($pdir, 'variations')   # 결과 폴더 (resize_from_pc 가 PSD 옆에 만듦)

$ALLOWED = @('https://osmu-banner.web.app', 'https://osmu-banner.firebaseapp.com', 'http://localhost:5050', 'http://127.0.0.1:5050')   # 5050: 웹에 올리기 전 로컬 미리보기
if ($env:OSMU_EXTRA_ORIGIN) { $ALLOWED += ($env:OSMU_EXTRA_ORIGIN -split ',') }
$HOSTS = @("localhost:$Port", "127.0.0.1:$Port")

$home2 = if ($env:USERPROFILE) { $env:USERPROFILE } else { $HOME }
$dl = Join-Path $home2 'Downloads'
try { $p = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path; if ($p -and (Test-Path $p)) { $dl = $p } } catch {}

$ps = $null
if (Test-Path 'C:\Program Files\Adobe') {
  $ps = Get-ChildItem 'C:\Program Files\Adobe' -Directory -Filter 'Adobe Photoshop*' -ErrorAction SilentlyContinue |
        Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'Photoshop.exe' } |
        Where-Object { Test-Path $_ } | Select-Object -First 1
}
if ($env:OSMU_PHOTOSHOP) { $ps = $env:OSMU_PHOTOSHOP }   # 시험용 (평소엔 비워 둠)
$auto = Join-Path $here 'osmu_auto.jsx'
$missing = @()
foreach ($need in @('osmu_auto.jsx', 'resize_from_pc_v1.0.jsx')) { if (-not (Test-Path (Join-Path $here $need))) { $missing += $need } }

$vdir = Join-Path $here 'variations'
New-Item -ItemType Directory -Force -Path $vdir | Out-Null
$jdir = Join-Path $here 'jobs'
New-Item -ItemType Directory -Force -Path $jdir | Out-Null
$hb = Join-Path $vdir 'osmu_helper.js'
$status = Join-Path $vdir 'osmu_status.js'
$review = [IO.Path]::Combine($rdir, 'osmu_review_data.js')   # 미리보기 목록은 PSD 폴더 쪽 variations 에 생겨요

$script:queue = New-Object System.Collections.ArrayList
$script:job = $null
$script:lastNote = ''

function Now-Ms { [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
$script:logFile = Join-Path (Join-Path $here 'variations') 'osmu_helper_log.txt'
function Say($m) {
  $line = "[{0:MM-dd HH:mm:ss}] {1}" -f (Get-Date), $m
  Write-Host $line
  if ($Quiet) { try { [IO.File]::AppendAllText($script:logFile, $line + "`r`n", $utf8) } catch {} }
}
$script:quit = $false
function Beat {
  $b = if ($script:job) { 'true' } else { 'false' }
  try { [IO.File]::WriteAllText($hb, "window.OSMU_HELPER={""t"":$(Now-Ms),""busy"":$b,""v"":""$VERSION""};", $utf8) } catch {}
}
function Read-JsVar($path, $name) {
  # window.NAME={...};  → {...} 문자열 (없거나 형식이 다르면 $null)
  if (-not (Test-Path $path)) { return $null }
  try { $t = [IO.File]::ReadAllText($path, $utf8) } catch { return $null }
  $t = $t.TrimStart([char]0xFEFF).Trim()
  $pre = "window.$name="
  if (-not $t.StartsWith($pre)) { return $null }
  $t = $t.Substring($pre.Length).Trim()
  if ($t.EndsWith(';')) { $t = $t.Substring(0, $t.Length - 1) }
  return $t
}
function Enqueue($path, $from) {
  [void]$script:queue.Add($path)
  Say ("받음 ({0}): {1}  · 대기 {2}개" -f $from, [IO.Path]::GetFileName($path), $script:queue.Count)
}
function Start-Next {
  if ($script:job -or $script:queue.Count -eq 0) { return }
  $f = $script:queue[0]; $script:queue.RemoveAt(0)
  $name = [IO.Path]::GetFileName($f)
  $mode = if ($name -like 'osmu_plan_*') { 1 } else { 2 }
  $label = if ($mode -eq 1) { '1단계 미리보기' } else { '2단계 최종' }
  $id = [string](Now-Ms)
  if (-not $ps -or $missing.Count -or -not (Pdir-Ok)) {
    $why = if (-not $ps) { '포토샵 실행 파일을 못 찾았어요 (C:\Program Files\Adobe\Adobe Photoshop ...).' } elseif ($missing.Count) { ($missing -join ', ') + ' 파일이 이 폴더에 없어요.' } else { "대표 PSD 폴더를 못 찾았어요: $pdir (osmu_config.txt 의 psd_dir, 구글 드라이브가 켜져 있는지 확인해 주세요)" }
    $j = '{"t":' + (Now-Ms) + ',"job":"' + $id + '","state":"error","mode":' + $mode + ',"file":"","started":"","ended":"","steps":[],"msgs":[' + (ConvertTo-Json $why -Compress) + ']}'
    try { [IO.File]::WriteAllText($status, "window.OSMU_STATUS=$j;", $utf8) } catch {}
    Say "  $label 실행 못 함: $why"
    return
  }
  [IO.File]::WriteAllText((Join-Path $here 'osmu_job.txt'), "id=$id`r`nmode=$mode`r`nfile=$f`r`npsd_dir=$pdir`r`n", $utf8)
  Say "$label 시작: $name"
  $script:job = @{ id = $id; label = $label; deadline = (Get-Date).AddMinutes(30) }
  Start-Process -FilePath $ps -ArgumentList ('"' + $auto + '"')
}
function Check-Job {
  if (-not $script:job) { return }
  $t = Read-JsVar $status 'OSMU_STATUS'
  $mine = $t -and ($t -match ('"job":"' + $script:job.id + '"'))
  if ($mine -and $t -match '"state":"done"') { Say ("{0} 끝. 대시보드에 결과가 떠요." -f $script:job.label); $script:job = $null }
  elseif ($mine -and $t -match '"state":"error"') { Say ("{0} 끝났지만 문제가 있어요. 대시보드에서 확인해 주세요." -f $script:job.label); $script:job = $null }
  elseif ((Get-Date) -gt $script:job.deadline) { Say '  30분이 지나도 안 끝나서 기다리기를 멈췄어요. 포토샵에 확인 창이 떠 있는지 봐 주세요.'; $script:job = $null }
}

# ---------- 작은 웹 서버 (127.0.0.1 전용) ----------
function Send($stream, [int]$code, $ctype, [byte[]]$body, $origin, [switch]$Preflight) {
  $reason = @{ 200 = 'OK'; 204 = 'No Content'; 400 = 'Bad Request'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed'; 413 = 'Payload Too Large'; 500 = 'Server Error' }[$code]
  $h = "HTTP/1.1 $code $reason`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`nVary: Origin`r`n"
  if ($origin) {
    $h += "Access-Control-Allow-Origin: $origin`r`n"
    if ($Preflight) { $h += "Access-Control-Allow-Methods: GET, POST, OPTIONS`r`nAccess-Control-Allow-Headers: Content-Type`r`nAccess-Control-Allow-Private-Network: true`r`nAccess-Control-Max-Age: 600`r`n" }
  }
  $hb2 = [Text.Encoding]::ASCII.GetBytes($h + "`r`n")
  $stream.Write($hb2, 0, $hb2.Length)
  if ($body.Length) { $stream.Write($body, 0, $body.Length) }
  $stream.Flush()
}
function SendJson($stream, [int]$code, [string]$json, $origin) { Send $stream $code 'application/json; charset=utf-8' ($utf8.GetBytes($json)) $origin }
function Read-Request($client) {
  $client.ReceiveTimeout = 1500
  $s = $client.GetStream()
  $buf = New-Object byte[] 65536
  $ms = New-Object IO.MemoryStream
  $hdrEnd = -1
  while ($hdrEnd -lt 0) {
    $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { return $null }
    $ms.Write($buf, 0, $n)
    $all = $ms.ToArray()
    for ($i = [Math]::Max(0, $all.Length - $n - 3); $i -le $all.Length - 4; $i++) {
      if ($all[$i] -eq 13 -and $all[$i + 1] -eq 10 -and $all[$i + 2] -eq 13 -and $all[$i + 3] -eq 10) { $hdrEnd = $i; break }
    }
    if ($ms.Length -gt 65536 -and $hdrEnd -lt 0) { return $null }
  }
  $all = $ms.ToArray()
  $head = [Text.Encoding]::ASCII.GetString($all, 0, $hdrEnd)
  $lines = $head -split "`r`n"
  $parts = $lines[0] -split ' '
  $req = @{ method = $parts[0]; target = $parts[1]; headers = @{}; body = $null; stream = $s }
  for ($i = 1; $i -lt $lines.Length; $i++) { $k = $lines[$i].IndexOf(':'); if ($k -gt 0) { $req.headers[$lines[$i].Substring(0, $k).Trim().ToLower()] = $lines[$i].Substring($k + 1).Trim() } }
  $len = [int64]0; if ($req.headers['content-length']) { $len = [int64]$req.headers['content-length'] }
  if ($req.method -eq 'POST' -and $req.target -like '/upload*') {
    # PSD 받기: 큰 파일이라 여기서 다 읽지 않고, 이미 받은 앞부분만 넘기고 Save-Upload 가 이어서 파일로 씀
    $have = $all.Length - ($hdrEnd + 4)
    $pre = New-Object byte[] ([Math]::Max(0, $have))
    if ($have -gt 0) { [Array]::Copy($all, $hdrEnd + 4, $pre, 0, $have) }
    $req.upload = $true; $req.len = $len; $req.pre = $pre
    return $req
  }
  if ($len -gt 2MB) { $req.tooBig = $true; return $req }
  $have = $all.Length - ($hdrEnd + 4)
  $body = New-Object IO.MemoryStream
  if ($have -gt 0) { $body.Write($all, $hdrEnd + 4, $have) }
  while ($body.Length -lt $len) { $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $body.Write($buf, 0, $n) }
  $req.body = $utf8.GetString($body.ToArray())
  return $req
}
function Review-Files {
  $t = Read-JsVar $review 'OSMU_REVIEW'; if (-not $t) { return @() }
  try { $o = $t | ConvertFrom-Json } catch { return @() }
  return @($o.files)
}
function Path-ForUrl($u) {
  if ($u -match '^variations/(preview|export)/[^/\\]+$') { return [IO.Path]::Combine($pdir, ([Uri]::UnescapeDataString($u) -replace '/', [IO.Path]::DirectorySeparatorChar)) }
  if ($u -match '^file:///') { return [Uri]::UnescapeDataString($u.Substring(8)) }
  return $null
}
function Psd-Size($fp) {
  # PSD 머리말: 0~3 '8BPS', 14~17 세로, 18~21 가로 (열지 않고 26바이트만 읽음)
  try {
    $fs = [IO.File]::Open($fp, 'Open', 'Read', 'ReadWrite')
    try { $b = New-Object byte[] 26; $n = $fs.Read($b, 0, 26) } finally { $fs.Close() }
    if ($n -lt 26 -or $b[0] -ne 56 -or $b[1] -ne 66 -or $b[2] -ne 80 -or $b[3] -ne 83) { return $null }
    $h = ([int64]$b[14] * 16777216) + ([int64]$b[15] * 65536) + ([int64]$b[16] * 256) + [int64]$b[17]
    $w = ([int64]$b[18] * 16777216) + ([int64]$b[19] * 65536) + ([int64]$b[20] * 256) + [int64]$b[21]
    return @{ w = $w; h = $h }
  } catch { return $null }
}
function Psd-ListJson {
  $items = @()
  if (-not (Pdir-Ok)) { return '[]' }
  foreach ($f in @(Get-ChildItem -LiteralPath $pdir -File -Filter '*.psd' -ErrorAction SilentlyContinue)) {
    $z = Psd-Size $f.FullName
    $w = 0; $h = 0; if ($z) { $w = $z.w; $h = $z.h }
    $ms = ([DateTimeOffset]$f.LastWriteTimeUtc).ToUnixTimeMilliseconds()
    $items += ('{"name":' + (ConvertTo-Json ([string]$f.Name) -Compress) + ',"w":' + $w + ',"h":' + $h + ',"ms":' + $ms + ',"mb":' + [Math]::Round($f.Length / 1MB, 1) + '}')
  }
  return '[' + ($items -join ',') + ']'
}
function Safe-PsdName($n) {
  $n = [IO.Path]::GetFileName(([string]$n).Replace('/', '\'))
  $n = ($n -replace '[\x00-\x1f\\/:*?"<>|]', '_').Trim().TrimStart('.')
  if (-not $n -or $n.Length -gt 150 -or $n -notmatch '\.psd$') { return $null }
  return $n
}
function Save-Upload($req, $query, $origin) {
  # 대시보드 [파일 넣기]: 고른 PSD를 그대로 받아 대표 PSD 폴더에 저장 (같은 이름이면 새 파일로 바꿈)
  $s = $req.stream
  $name = $null
  foreach ($kv in ($query -split '&')) { if ($kv.StartsWith('name=')) { $name = [Uri]::UnescapeDataString($kv.Substring(5).Replace('+', ' ')) } }
  $name = Safe-PsdName $name
  if (-not $name) { SendJson $s 400 '{"ok":false,"why":"bad name"}' $origin; return }
  if ($req.len -le 0 -or $req.len -gt 4GB) { SendJson $s 413 '{"ok":false,"why":"too big"}' $origin; return }
  if (-not (Pdir-Ok)) { SendJson $s 200 '{"ok":false,"why":"nodir"}' $origin; return }
  $tmp = [IO.Path]::Combine($pdir, '.osmu_upload_' + (Now-Ms) + '.tmp')
  $dst = [IO.Path]::Combine($pdir, $name)
  [int64]$got = 0
  try {
    $s.ReadTimeout = 30000
    $fs = [IO.File]::Create($tmp)
    try {
      if ($req.pre.Length) { $fs.Write($req.pre, 0, $req.pre.Length); $got = $req.pre.Length }
      $buf = New-Object byte[] 1048576
      while ($got -lt $req.len) {
        $want = [int][Math]::Min([int64]$buf.Length, [int64]($req.len - $got))
        $n = $s.Read($buf, 0, $want); if ($n -le 0) { break }
        $fs.Write($buf, 0, $n); $got += $n
      }
    } finally { $fs.Close() }
    $z = if ($got -eq $req.len) { Psd-Size $tmp } else { $null }
    if (-not $z) {
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
      $why = if ($got -lt $req.len) { 'incomplete' } else { 'not psd' }
      SendJson $s 400 ('{"ok":false,"why":"' + $why + '"}') $origin; return
    }
    if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Force }
    [IO.File]::Move($tmp, $dst)
  } catch {
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
    Say "  PSD 저장 실패: $name ($_)"
    SendJson $s 500 '{"ok":false,"why":"save"}' $origin; return
  }
  $mb = [Math]::Round($req.len / 1MB, 1)
  Say ("PSD 받음: {0} ({1}x{2}, {3}MB) → {4}" -f $name, $z.w, $z.h, $mb, $pdir)
  SendJson $s 200 ('{"ok":true,"name":' + (ConvertTo-Json ([string]$name) -Compress) + ',"w":' + $z.w + ',"h":' + $z.h + ',"mb":' + $mb + '}') $origin
}
function Text-Of($fp) {
  if (-not (Test-Path -LiteralPath $fp)) { return $null }
  try { return ([IO.File]::ReadAllText($fp, $utf8)).TrimStart([char]0xFEFF) } catch { return $null }
}
function Ms-Of($fp) { if (Test-Path -LiteralPath $fp) { return ([DateTimeOffset](Get-Item -LiteralPath $fp).LastWriteTimeUtc).ToUnixTimeMilliseconds() } else { return 0 } }
function Handle($req) {
  $s = $req.stream
  $origin = $req.headers['origin']; $okOrigin = $origin -and ($ALLOWED -contains $origin)
  $hostOk = $HOSTS -contains $req.headers['host']
  $path = $req.target; $query = ''
  $q = $path.IndexOf('?'); if ($q -ge 0) { $query = $path.Substring($q + 1); $path = $path.Substring(0, $q) }
  if (-not $hostOk) { SendJson $s 403 '{"ok":false,"why":"host"}' $null; return }
  if ($req.method -eq 'OPTIONS') {
    if ($okOrigin) { Send $s 204 'text/plain' (New-Object byte[] 0) $origin -Preflight } else { SendJson $s 403 '{"ok":false,"why":"origin"}' $null }
    return
  }
  if ($path -eq '/ping') { SendJson $s 200 ('{"ok":true,"app":"osmu-helper","v":"' + $VERSION + '","originOk":' + ([string][bool]$okOrigin).ToLower() + '}') $(if ($okOrigin) { $origin } else { $null }); return }
  if (-not $okOrigin) { SendJson $s 403 '{"ok":false,"why":"origin"}' $null; Say "  허용하지 않은 곳에서 온 요청을 막았어요: $origin"; return }
  if ($req.upload) { if ($path -eq '/upload') { Save-Upload $req $query $origin } else { SendJson $s 404 '{"ok":false,"why":"no such path"}' $origin }; return }
  if ($req.tooBig) { SendJson $s 413 '{"ok":false,"why":"too big"}' $origin; return }

  if ($req.method -eq 'GET' -and $path -eq '/status') {
    $st = Read-JsVar $status 'OSMU_STATUS'; if (-not $st) { $st = 'null' }
    $busy = if ($script:job) { 'true' } else { 'false' }
    $psOk = if ($ps) { 'true' } else { 'false' }
    $json = '{"ok":true,"v":"' + $VERSION + '","quiet":' + $(if ($Quiet) { 'true' } else { 'false' }) + ',"t":' + (Now-Ms) + ',"busy":' + $busy + ',"queue":' + $script:queue.Count + ',"photoshop":' + $psOk + ',"folder":' + (ConvertTo-Json ([string]$pdir) -Compress) + ',"psdDirOk":' + $(if (Pdir-Ok) { 'true' } else { 'false' }) + ',"status":' + $st + '}'
    SendJson $s 200 $json $origin; return
  }
  if ($req.method -eq 'GET' -and $path -eq '/review') {
    $t = Read-JsVar $review 'OSMU_REVIEW'; if (-not $t) { $t = 'null' }
    SendJson $s 200 ('{"ok":true,"review":' + $t + '}') $origin; return
  }
  if ($req.method -eq 'GET' -and $path -eq '/file') {
    $u = $null
    foreach ($kv in ($query -split '&')) { if ($kv.StartsWith('u=')) { $u = [Uri]::UnescapeDataString($kv.Substring(2).Replace('+', ' ')) } }
    $listed = $false; foreach ($f in (Review-Files)) { if ($f.url -eq $u) { $listed = $true; break } }
    $fp = if ($listed) { Path-ForUrl $u } else { $null }
    if (-not $fp -or -not (Test-Path -LiteralPath $fp) -or ($fp -notmatch '\.(jpe?g|png)$')) { SendJson $s 404 '{"ok":false,"why":"not listed"}' $origin; return }
    $ct = if ($fp -match '\.png$') { 'image/png' } else { 'image/jpeg' }
    Send $s 200 $ct ([IO.File]::ReadAllBytes($fp)) $origin; return
  }
  if ($req.method -eq 'GET' -and $path -eq '/psds') {
    SendJson $s 200 ('{"ok":true,"folder":' + (ConvertTo-Json ([string]$pdir) -Compress) + ',"psdDirOk":' + $(if (Pdir-Ok) { 'true' } else { 'false' }) + ',"psds":' + (Psd-ListJson) + '}') $origin; return
  }
  if ($req.method -eq 'GET' -and $path -eq '/report') {
    $fin = [IO.Path]::Combine($rdir, 'report.txt'); $pre = [IO.Path]::Combine($rdir, 'preview', 'report.txt')
    $ft = Text-Of $fin; $pt = Text-Of $pre
    $fj = if ($ft -ne $null) { ConvertTo-Json $ft -Compress } else { 'null' }
    $pj = if ($pt -ne $null) { ConvertTo-Json $pt -Compress } else { 'null' }
    SendJson $s 200 ('{"ok":true,"final":' + $fj + ',"finalMs":' + (Ms-Of $fin) + ',"preview":' + $pj + ',"previewMs":' + (Ms-Of $pre) + '}') $origin; return
  }
  if ($req.method -eq 'POST' -and $path -eq '/open') {
    # 정해진 폴더만 열어요 (대표 PSD 폴더, 결과 JPG, 결과 PSD, 미리보기)
    try { $o = $req.body | ConvertFrom-Json } catch { $o = $null }
    $map = @{ folder = $pdir; export = [IO.Path]::Combine($rdir, 'export'); psd = [IO.Path]::Combine($rdir, 'psd'); preview = [IO.Path]::Combine($rdir, 'preview') }
    $what = if ($o) { [string]$o.what } else { '' }
    if (-not $map.ContainsKey($what)) { SendJson $s 400 '{"ok":false,"why":"bad folder"}' $origin; return }
    $fp = $map[$what]
    if (-not (Test-Path -LiteralPath $fp)) { SendJson $s 200 '{"ok":false,"why":"none"}' $origin; return }
    Start-Process -FilePath 'explorer.exe' -ArgumentList ('"' + $fp + '"')
    Say "폴더 열기: $fp"
    SendJson $s 200 '{"ok":true}' $origin; return
  }
  if ($req.method -eq 'POST' -and $path -eq '/quit') {
    SendJson $s 200 '{"ok":true}' $origin
    Say '웹 대시보드에서 [도우미 끄기]를 눌러서 꺼요.'
    $script:quit = $true; return
  }
  if ($req.method -eq 'POST' -and $path -eq '/job') {
    try { $o = $req.body | ConvertFrom-Json } catch { $o = $null }
    if (-not $o -or -not ($o.name -match '^osmu_(plan|confirm)_[A-Za-z0-9_-]+\.txt$') -or -not $o.text) { SendJson $s 400 '{"ok":false,"why":"bad job"}' $origin; return }
    $fp = Join-Path $jdir $o.name
    [IO.File]::WriteAllText($fp, [string]$o.text, $utf8)
    Enqueue $fp '웹 대시보드'
    SendJson $s 200 ('{"ok":true,"queued":' + $script:queue.Count + ',"busy":' + $(if ($script:job) { 'true' } else { 'false' }) + ',"photoshop":' + $(if ($ps) { 'true' } else { 'false' }) + '}') $origin
    return
  }
  SendJson $s 404 '{"ok":false,"why":"no such path"}' $origin
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
try { $listener.Start() } catch {
  if ($Quiet) { Say "이미 켜져 있어서 새로 켜지 않았어요 (포트 $Port 사용 중)."; exit 0 }
  Write-Host "포트 $Port 를 열 수 없어요. 도우미가 이미 켜져 있는지 확인해 주세요. ($_)"; Read-Host '엔터를 누르면 닫혀요'; exit 1
}
if ($Quiet) { Say "도우미 v$VERSION 를 창 없이 켰어요. (대표 PSD 폴더: $pdir)" }
if (-not (Pdir-Ok)) { Say "  대표 PSD 폴더를 못 찾았어요: $pdir  → osmu_config.txt 의 psd_dir 와 구글 드라이브가 켜져 있는지 확인해 주세요." }

$seen = @{}
if (-not $NoDownloads -and (Test-Path $dl)) {
  Get-ChildItem $dl -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^osmu_(plan|confirm)_.*\.txt$' } |
    ForEach-Object { $seen[$_.FullName + '|' + $_.LastWriteTimeUtc.Ticks] = 1 }
}

Write-Host ''
Write-Host "배너 자동화 도우미 v$VERSION 가 켜졌어요. 이 창은 열어 두세요. (닫으면 꺼져요)"
Write-Host "  웹 대시보드  : https://osmu-banner.web.app  (이 PC에서 열기)"
Write-Host "  연결 주소    : http://localhost:$Port  (이 PC 안에서만)"
Write-Host "  다운로드 폴더: $dl  (로컬 b_dashboard.html 용, 예전처럼 지켜봐요)"
Write-Host ("  대표 PSD 폴더: $pdir" + $(if ($pdirSet) { '  (osmu_config.txt 에서 지정)' } else { '' }))
if ($ps) { Write-Host "  포토샵       : $ps" } else { Write-Host '  포토샵       : 못 찾았어요 (C:\Program Files\Adobe\Adobe Photoshop ...). 작업을 받으면 오류로 알려 줘요.' }
if ($missing.Count) { Write-Host ('  빠진 파일    : ' + ($missing -join ', ')) }
Write-Host ''

$lastBeat = [DateTime]::MinValue; $lastScan = [DateTime]::MinValue
while (-not $script:quit) {
  try {
    if ($listener.Pending()) {
      $c = $listener.AcceptTcpClient()
      try { $r = Read-Request $c; if ($r) { Handle $r } } catch { try { SendJson $c.GetStream() 500 '{"ok":false,"why":"error"}' $null } catch {} ; Say "  요청 처리 중 오류: $_" } finally { $c.Close() }
      continue
    }
    $now = Get-Date
    if (($now - $lastScan).TotalSeconds -ge 2) {
      $lastScan = $now
      if (-not $NoDownloads -and (Test-Path $dl)) {
        Get-ChildItem $dl -File -ErrorAction SilentlyContinue |
          Where-Object { $_.Name -match '^osmu_(plan|confirm)_.*\.txt$' -and -not $seen.ContainsKey($_.FullName + '|' + $_.LastWriteTimeUtc.Ticks) } |
          Sort-Object LastWriteTimeUtc | ForEach-Object { $seen[$_.FullName + '|' + $_.LastWriteTimeUtc.Ticks] = 1; Start-Sleep -Milliseconds 700; Enqueue $_.FullName '다운로드 폴더' }
      }
      Check-Job
      Start-Next
    }
    if (($now - $lastBeat).TotalSeconds -ge 2) { $lastBeat = $now; Beat }
    Start-Sleep -Milliseconds 40
  } catch { Say "  오류: $_"; Start-Sleep -Milliseconds 500 }
}
try { $listener.Stop() } catch {}
try { Remove-Item -LiteralPath $hb -ErrorAction SilentlyContinue } catch {}
Say '도우미를 껐어요.'
