# osmu_helper.ps1  (v2.5 · 배너 자동화 도우미)
# v2.5: 최종 JPG·PSD를 기획전별 폴더(variations\export\<기획전>, variations\psd\<기획전>)에서 찾고 열기
# v2.4: 포토샵 자동화 연결(COM)로 실행해서 "스크립트를 실행하려고 합니다" 창이 뜨지 않음 (포토샵 경고 설정은 바꾸지 않음)
# v2.3: 대표 PSD를 기획전마다 master\<기획전 이름> 폴더에 따로 보관 (/psds?promo=, 대시보드에서 PSD 넣기 /psd, 폴더 열기)
# v2.2: -Quiet (창 없이 실행, 이미 켜져 있으면 조용히 끝남, 기록은 variations\osmu_helper_log.txt), 웹에서 끄기(/quit)
# v2.1: 대표 PSD 목록(/psds), 폴더 열기(/open), 리포트 보기(/report) 추가
# 켜 두면 두 가지 길로 대시보드 작업을 받아 포토샵에 넘겨요.
#   1) 웹 대시보드(https://osmu-banner.web.app)가 이 PC의 http://localhost:47615 로 직접 보냄  ← v2.0 새 기능
#   2) 예전처럼 다운로드 폴더에 저장된 osmu_plan_*.txt / osmu_confirm_*.txt 를 지켜봄 (로컬 b_dashboard.html 용)
# 진행 상황은 variations/osmu_status.js, 결과 목록은 variations/osmu_review_data.js 를 그대로 씀 (osmu_auto.jsx, resize_from_pc_v1.0.jsx 는 v1.0 그대로)
# 이 파일은 TestA(대표 PSD가 있는 폴더)에 두고 osmu_helper_start.bat 로 켜요. 창을 닫으면 꺼져요.
# 보안: 127.0.0.1(이 PC)에서만 받고, 허용한 대시보드 주소(Origin)와 Host 가 맞는 요청만 처리해요.
param([int]$Port = 47615, [switch]$NoDownloads, [switch]$Quiet, [string]$RunJob)
$ErrorActionPreference = 'Continue'
$here = $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$VERSION = '2.5'

$ALLOWED = @('https://osmu-banner.web.app', 'https://osmu-banner.firebaseapp.com')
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
$review = Join-Path $vdir 'osmu_review_data.js'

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
  if (-not $ps -or $missing.Count) {
    $why = if (-not $ps) { '포토샵 실행 파일을 못 찾았어요 (C:\Program Files\Adobe\Adobe Photoshop ...).' } else { ($missing -join ', ') + ' 파일이 이 폴더에 없어요.' }
    $j = '{"t":' + (Now-Ms) + ',"job":"' + $id + '","state":"error","mode":' + $mode + ',"file":"","started":"","ended":"","steps":[],"msgs":[' + (ConvertTo-Json $why -Compress) + ']}'
    try { [IO.File]::WriteAllText($status, "window.OSMU_STATUS=$j;", $utf8) } catch {}
    Say "  $label 실행 못 함: $why"
    return
  }
  [IO.File]::WriteAllText((Join-Path $here 'osmu_job.txt'), "id=$id`r`nmode=$mode`r`nfile=$f`r`n", $utf8)
  Say "$label 시작: $name"
  $script:job = @{ id = $id; label = $label; deadline = (Get-Date).AddMinutes(30) }
  # 포토샵이 끝날 때까지 기다리는 호출이라, 도우미가 멈추지 않게 따로 띄운 창 없는 PowerShell 에서 실행
  Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $here 'osmu_helper.ps1') + '" -Quiet -RunJob ' + $id)
}
function Connect-Photoshop {
  # 이미 켜진 포토샵이 있으면 그 버전에, 없으면 기본으로 등록된 포토샵에 연결 (꺼져 있으면 켜짐)
  $ids = @()
  $run = Get-Process Photoshop -ErrorAction SilentlyContinue | Where-Object { $_.Path } | Select-Object -First 1
  if ($run) {
    foreach ($k in [Microsoft.Win32.Registry]::ClassesRoot.GetSubKeyNames()) {
      if ($k -notmatch '^Photoshop\.Application\.\d+\z') { continue }
      $c = [Microsoft.Win32.Registry]::GetValue("HKEY_CLASSES_ROOT\$k\CLSID", '', $null)
      $srv = [string][Microsoft.Win32.Registry]::GetValue("HKEY_CLASSES_ROOT\CLSID\$c\LocalServer32", '', $null)
      if ($c -and $srv.IndexOf($run.Path, [StringComparison]::OrdinalIgnoreCase) -ge 0) { $ids += $k }
    }
  }
  foreach ($k in ($ids + 'Photoshop.Application')) { try { return (New-Object -ComObject $k -ErrorAction Stop) } catch { Say "  포토샵 연결 실패 ($k): $($_.Exception.Message)" } }
  return $null
}
function Invoke-Job($id) {
  $app = Connect-Photoshop
  if (-not $app) {
    Say '  자동화 연결이 안 돼서 예전 방식으로 실행해요. 포토샵에 확인 창이 뜨면 [예]를 눌러 주세요.'
    Start-Process -FilePath $ps -ArgumentList ('"' + $auto + '"'); return
  }
  $code = '$.evalFile(new File("' + $auto.Replace('%', '%25').Replace('\', '/') + '"));'
  $until = (Get-Date).AddMinutes(5)
  while ($true) {
    try { [void]$app.DoJavaScript($code); return } catch {
      $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
      # 포토샵이 켜지는 중이거나 다른 창이 떠 있어 바쁘면 (호출 거절) 잠시 뒤 다시
      if (@(-2147418111, -2147417846) -contains $e.HResult -and (Get-Date) -lt $until) { Start-Sleep -Seconds 2; continue }
      Say "  포토샵 실행 오류: $($e.Message)"
      $t = Read-JsVar $status 'OSMU_STATUS'
      if ($t -and $t -match ('"job":"' + $id + '","state":"(done|error)"')) { return }
      $why = '포토샵에서 실행하지 못했어요. 포토샵에 다른 창이 떠 있으면 닫고 다시 눌러 주세요. (' + $e.Message + ')'
      $mode = if ((Text-Of (Join-Path $here 'osmu_job.txt')) -match 'mode=2') { 2 } else { 1 }
      $j = '{"t":' + (Now-Ms) + ',"job":"' + $id + '","state":"error","mode":' + $mode + ',"file":"","started":"","ended":"","steps":[],"msgs":[' + (ConvertTo-Json $why -Compress) + ']}'
      try { [IO.File]::WriteAllText($status, "window.OSMU_STATUS=$j;", $utf8) } catch {}
      return
    }
  }
}
function Check-Job {
  if (-not $script:job) { return }
  $t = Read-JsVar $status 'OSMU_STATUS'
  # 맨 앞의 전체 상태만 봄 (steps 안에도 "state":"done" 이 있어서, 대표 하나만 끝나도 다 끝난 걸로 보던 문제)
  $end = if ($t -and $t -match ('"job":"' + $script:job.id + '","state":"(done|error)"')) { $Matches[1] } else { '' }
  if ($end -eq 'done') { Say ("{0} 끝. 대시보드에 결과가 떠요." -f $script:job.label); $script:job = $null }
  elseif ($end -eq 'error') { Say ("{0} 끝났지만 문제가 있어요. 대시보드에서 확인해 주세요." -f $script:job.label); $script:job = $null }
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
  if ($req.method -eq 'POST' -and $parts[1].StartsWith('/psd?')) {
    # PSD는 커서 메모리에 모으지 않고, 확인이 끝난 뒤 Save-Psd 가 바로 파일로 씀
    $n0 = $all.Length - ($hdrEnd + 4); $rest = New-Object byte[] $n0
    if ($n0 -gt 0) { [Array]::Copy($all, $hdrEnd + 4, $rest, 0, $n0) }
    $req.len = $len; $req.rest = $rest; $client.ReceiveTimeout = 30000; return $req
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
  if ($u -match '^variations/(preview|export|export/[^/\\]+)/[^/\\]+$') { return (Join-Path $here ([Uri]::UnescapeDataString($u) -replace '/', [IO.Path]::DirectorySeparatorChar)) }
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
function Psd-ListJson($dir) {
  $items = @()
  foreach ($f in @(Get-ChildItem -LiteralPath $dir -File -Filter '*.psd' -ErrorAction SilentlyContinue)) {
    $z = Psd-Size $f.FullName
    $w = 0; $h = 0; if ($z) { $w = $z.w; $h = $z.h }
    $ms = ([DateTimeOffset]$f.LastWriteTimeUtc).ToUnixTimeMilliseconds()
    $items += ('{"name":' + (ConvertTo-Json ([string]$f.Name) -Compress) + ',"w":' + $w + ',"h":' + $h + ',"ms":' + $ms + ',"mb":' + [Math]::Round($f.Length / 1MB, 1) + '}')
  }
  return '[' + ($items -join ',') + ']'
}
function Query-Val($query, $key) {
  foreach ($kv in ($query -split '&')) { if ($kv.StartsWith("$key=")) { return [Uri]::UnescapeDataString($kv.Substring($key.Length + 1).Replace('+', ' ')) } }
  return ''
}
function Promo-Dir($name) {
  # 기획전 PSD 폴더: TestA\master\<기획전 이름> (영문·숫자·_·- 만)
  if ([string]$name -notmatch '^[A-Za-z0-9_-]+\z') { return $null }
  return (Join-Path (Join-Path $here 'master') $name)
}
function Save-Psd($req, $query, $origin) {
  $s = $req.stream
  $dir = Promo-Dir (Query-Val $query 'promo'); $name = Query-Val $query 'name'
  if (-not $dir) { SendJson $s 400 '{"ok":false,"why":"bad promo"}' $origin; return }
  if ($name -notmatch '^[^.].*\.psd\z' -or $name.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0) { SendJson $s 400 '{"ok":false,"why":"bad name"}' $origin; return }
  $part = $null
  try {
    New-Item -ItemType Directory -Force -Path $dir -ErrorAction Stop | Out-Null
    $part = Join-Path $dir ('.upload_' + (Now-Ms) + '.part')
    $got = [int64]$req.rest.Length
    $fs = [IO.File]::Create($part)
    try {
      $fs.Write($req.rest, 0, $req.rest.Length)
      $buf = New-Object byte[] 1048576
      while ($got -lt $req.len) { $n = $s.Read($buf, 0, $buf.Length); if ($n -le 0) { break }; $fs.Write($buf, 0, $n); $got += $n }
    } finally { $fs.Close() }
    if ($got -ne $req.len) { SendJson $s 400 '{"ok":false,"why":"incomplete"}' $origin; return }
    $z = Psd-Size $part
    if (-not $z) { SendJson $s 400 '{"ok":false,"why":"not psd"}' $origin; return }
    # 같은 이름이 있으면 덮어쓰지 않고 _2, _3 … 으로 저장 (크기가 같으면 가장 최근 것을 씀)
    $base = [IO.Path]::GetFileNameWithoutExtension($name); $final = $name; $k = 2
    while (Test-Path -LiteralPath (Join-Path $dir $final)) { $final = "${base}_$k.psd"; $k++ }
    [IO.File]::Move($part, (Join-Path $dir $final))
    Say "PSD 넣음: $(Join-Path $dir $final)"
    SendJson $s 200 ('{"ok":true,"name":' + (ConvertTo-Json ([string]$final) -Compress) + ',"w":' + $z.w + ',"h":' + $z.h + '}') $origin
  } catch {
    Say "  PSD를 저장하지 못했어요: $_"
    SendJson $s 500 '{"ok":false,"why":"write failed"}' $origin
  } finally { if ($part -and (Test-Path -LiteralPath $part)) { Remove-Item -LiteralPath $part -Force -ErrorAction SilentlyContinue } }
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
  if ($req.tooBig) { SendJson $s 413 '{"ok":false,"why":"too big"}' $origin; return }

  if ($req.method -eq 'GET' -and $path -eq '/status') {
    $st = Read-JsVar $status 'OSMU_STATUS'; if (-not $st) { $st = 'null' }
    $busy = if ($script:job) { 'true' } else { 'false' }
    $psOk = if ($ps) { 'true' } else { 'false' }
    $json = '{"ok":true,"v":"' + $VERSION + '","quiet":' + $(if ($Quiet) { 'true' } else { 'false' }) + ',"t":' + (Now-Ms) + ',"busy":' + $busy + ',"queue":' + $script:queue.Count + ',"photoshop":' + $psOk + ',"folder":' + (ConvertTo-Json ([string]$here) -Compress) + ',"status":' + $st + '}'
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
    # promo 가 있으면 그 기획전 폴더만, 없으면 예전처럼 TestA 바로 아래
    $pn = Query-Val $query 'promo'; $d = $here
    if ($pn) { $d = Promo-Dir $pn; if (-not $d) { SendJson $s 400 '{"ok":false,"why":"bad promo"}' $origin; return } }
    SendJson $s 200 ('{"ok":true,"promo":' + (ConvertTo-Json ([string]$pn) -Compress) + ',"folder":' + (ConvertTo-Json ([string]$d) -Compress) + ',"psds":' + (Psd-ListJson $d) + '}') $origin; return
  }
  if ($req.method -eq 'POST' -and $path -eq '/psd') { Save-Psd $req $query $origin; return }
  if ($req.method -eq 'GET' -and $path -eq '/report') {
    $fin = Join-Path $vdir 'report.txt'; $pre = Join-Path (Join-Path $vdir 'preview') 'report.txt'
    $ft = Text-Of $fin; $pt = Text-Of $pre
    $fj = if ($ft -ne $null) { ConvertTo-Json $ft -Compress } else { 'null' }
    $pj = if ($pt -ne $null) { ConvertTo-Json $pt -Compress } else { 'null' }
    SendJson $s 200 ('{"ok":true,"final":' + $fj + ',"finalMs":' + (Ms-Of $fin) + ',"preview":' + $pj + ',"previewMs":' + (Ms-Of $pre) + '}') $origin; return
  }
  if ($req.method -eq 'POST' -and $path -eq '/open') {
    # 정해진 폴더만 열어요 (TestA, 결과 JPG, 결과 PSD, 미리보기)
    try { $o = $req.body | ConvertFrom-Json } catch { $o = $null }
    $map = @{ folder = $here; export = (Join-Path $vdir 'export'); psd = (Join-Path $vdir 'psd'); preview = (Join-Path $vdir 'preview') }
    $what = if ($o) { [string]$o.what } else { '' }
    if ($what -eq 'promo') {
      $pd = Promo-Dir $o.promo
      if ($pd) { New-Item -ItemType Directory -Force -Path $pd | Out-Null; $map.promo = $pd }
    }
    if (($what -eq 'export' -or $what -eq 'psd') -and [string]$o.promo -match '^[A-Za-z0-9_-]+\z') {
      # 그 기획전 결과 폴더가 있으면 거기로, 없으면 전체 폴더로
      $rd = Join-Path $map[$what] $o.promo; if (Test-Path -LiteralPath $rd) { $map[$what] = $rd }
    }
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

if ($RunJob) { Invoke-Job $RunJob; exit 0 }   # Start-Next 가 띄운 실행 전용 모드 (웹 서버는 켜지 않음)

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
try { $listener.Start() } catch {
  if ($Quiet) { Say "이미 켜져 있어서 새로 켜지 않았어요 (포트 $Port 사용 중)."; exit 0 }
  Write-Host "포트 $Port 를 열 수 없어요. 도우미가 이미 켜져 있는지 확인해 주세요. ($_)"; Read-Host '엔터를 누르면 닫혀요'; exit 1
}
if ($Quiet) { Say "도우미 v$VERSION 를 창 없이 켰어요. (폴더: $here)" }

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
Write-Host "  대표 PSD 폴더: $(Join-Path $here 'master')\<기획전 이름>"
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
