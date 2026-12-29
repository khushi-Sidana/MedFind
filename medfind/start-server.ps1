<#
.SYNOPSIS
    Starts MedFind locally using the exact same API handler used on Netlify.
#>
param(
    [int]$Port = 3000,
    [switch]$NoBrowser
)

Set-Location $PSScriptRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "ERROR: Node.js (>= 20) is required to run MedFind locally." -ForegroundColor Red
    exit 1
}

$env:PORT = "$Port"
$url = "http://localhost:$Port"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   MedFind v3.0 (Netlify-native) - Local Preview Server" -ForegroundColor Green
Write-Host "   URL: $url" -ForegroundColor Green
Write-Host "   Press Ctrl+C to stop." -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

if (-not $NoBrowser) {
    Start-Job -ScriptBlock {
        param($u)
        Start-Sleep -Seconds 1
        Start-Process $u
    } -ArgumentList $url | Out-Null
}

node server.js
