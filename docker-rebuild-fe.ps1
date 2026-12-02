$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$ImageName = 'youngone-carbooking-fe:ui-refined'
$ContainerName = 'youngone-carbooking-fe'

Write-Host 'Building updated Car Booking FE image (3005 -> 80, API -> 8085)...'
docker build --no-cache --build-arg VITE_SERVER_IP=10.232.100.69 --build-arg VITE_FRONTEND_PORT=3005 --build-arg VITE_BACKEND_PORT=8085 --build-arg VITE_PROTOCOL=http -t $ImageName .
if ($LASTEXITCODE -ne 0) { throw 'Docker FE image build failed. Existing container was not changed.' }

$existing = docker ps -a --filter "name=^/$ContainerName$" --format '{{.ID}}'
if ($LASTEXITCODE -ne 0) { throw 'Failed to inspect existing Docker containers.' }
if ($existing) {
  docker rm -f $ContainerName
  if ($LASTEXITCODE -ne 0) { throw 'Failed to remove existing FE container.' }
}
docker run -d --name $ContainerName --restart unless-stopped -p 3005:80 $ImageName
if ($LASTEXITCODE -ne 0) { throw 'New FE container failed to start.' }
Write-Host 'Car Booking FE: http://10.232.100.69:3005'
docker ps --filter "name=^/$ContainerName$"
