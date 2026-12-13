# 가치관 경매게임 로컬 테스트: 인터넷 없이 내 컴퓨터에서 사이트와 게임 서버를 함께 띄웁니다.
# 실행: 이 폴더에서  powershell -ExecutionPolicy Bypass -File .\local_test.ps1
#       같은 와이파이의 휴대폰으로도 테스트하려면 끝에 -wifi 를 붙입니다. (-wifi 없이는 이 컴퓨터에서만 열립니다.)
# - 사이트: http://localhost:8788/FFWPU/value_auction_game/index.html (사이트 맨 위 폴더를 띄웁니다. 공통 CSS가 ../../ 에 있기 때문입니다.)
# - 게임 서버: http://localhost:8787 (js/auction_config.js가 로컬 주소에서 열리면 자동으로 이 서버를 씁니다.)
# - -wifi로 띄웠다면 같은 와이파이의 휴대폰에서 http://<이 컴퓨터 IP>:8788/FFWPU/value_auction_game/index.html 로 들어오면 됩니다.
#   이때는 공유기 밖에서도 이 컴퓨터 주소로 들어올 수 있으니 테스트가 끝나면 바로 창을 닫아 주세요.
# 끝낼 때는 새로 열린 창 두 개를 닫으면 됩니다. 로컬 서버의 방 기록은 server/.wrangler 폴더에만 남고 실제 서버와 섞이지 않습니다.

param([switch]$wifi)

$game_folder = $PSScriptRoot
$bind_address = if ($wifi) { "0.0.0.0" } else { "127.0.0.1" }
$server_script = if ($wifi) { "local_wifi" } else { "local" }
$site_root = (Resolve-Path (Join-Path $game_folder "..\..")).Path
$server_folder = Join-Path $game_folder "server"

if (-not (Test-Path (Join-Path $server_folder "node_modules"))) {
	Write-Host "server/node_modules가 없습니다. 인터넷이 될 때 server 폴더에서 npm install을 한 번 실행해 주세요." -ForegroundColor Yellow
	exit 1
}

$python = Get-Command python -ErrorAction SilentlyContinue
if ($null -eq $python) { $python = Get-Command py -ErrorAction SilentlyContinue }
if ($null -eq $python) {
	Write-Host "python을 찾지 못했습니다. 사이트 서버를 띄우려면 Python이 필요합니다." -ForegroundColor Yellow
	exit 1
}

Start-Process -FilePath "powershell" -WorkingDirectory $site_root -ArgumentList @("-NoExit", "-Command", "& '$($python.Source)' -m http.server 8788 --bind $bind_address")
Start-Process -FilePath "powershell" -WorkingDirectory $server_folder -ArgumentList @("-NoExit", "-Command", "npm run $server_script")

Start-Sleep -Seconds 3
Start-Process "http://localhost:8788/FFWPU/value_auction_game/index.html"
Write-Host "사이트: http://localhost:8788/FFWPU/value_auction_game/index.html"
Write-Host "게임 서버: http://localhost:8787 (서버 창에 Ready가 보이면 준비 완료)"
