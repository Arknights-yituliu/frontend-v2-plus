$ErrorActionPreference = 'Stop'
$issueDir = Split-Path -Parent $PSScriptRoot
$template = Get-ChildItem -LiteralPath $issueDir -File -Filter '*模板*.pptx' |
    Where-Object { -not $_.Name.StartsWith('~$') } |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
$package = Get-ChildItem -LiteralPath $issueDir -File -Filter '收益速览素材包*.zip' |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $template) { throw '请将文件名含“模板”的收益速览 PPTX 放在启动脚本旁。' }
if (-not $package) { throw '请将收益速览素材包 ZIP 放在启动脚本旁，无需解压。' }

$stem = "A$(Get-Date -Format 'yyMM')-收益速览-AS-$(Get-Date -Format 'HHmm')"
$outputName = "$stem.pptx"
$index = 2
while (Test-Path -LiteralPath (Join-Path $issueDir $outputName)) {
    $outputName = "$stem-$index.pptx"
    $index++
}

Write-Host "模板 $($template.Name)"
Write-Host "素材包 $($package.Name)"
& (Join-Path $PSScriptRoot 'Build-YieldOverviewPpt.ps1') -IssueDir $issueDir -TemplateFile $template.Name -PackageFile $package.Name -OutputFile $outputName
