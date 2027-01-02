import JSZip from 'jszip'
import winLauncher from '../../../tools/yield-ppt/Build.cmd?raw'
import winEntry from '../../../tools/yield-ppt/Build-ThisYieldPpt.ps1?raw'
import winBuilder from '../../../tools/yield-ppt/Build-YieldOverviewPpt.ps1?raw'
import macLauncher from '../../../tools/yield-ppt/Build.command?raw'
import macBuilder from '../../../tools/yield-ppt/Build-YieldOverviewPpt.py?raw'

// Windows PowerShell 5.1 needs a BOM to read Chinese text as UTF-8.
function windowsText(text) {
  return '\uFEFF' + text.replace(/^\uFEFF/, '').replace(/\r?\n/g, '\r\n')
}

export async function buildScriptArchive(platform) {
  const zip = new JSZip()
  const windows = platform === 'Windows'
  const launcher = windows ? '组装收益速览PPT.cmd' : '组装收益速览PPT.command'
  if (windows) {
    zip.file(launcher, winLauncher.replace(/\r?\n/g, '\r\n'))
    zip.file('yield-ppt/Build-ThisYieldPpt.ps1', windowsText(winEntry))
    zip.file('yield-ppt/Build-YieldOverviewPpt.ps1', windowsText(winBuilder))
  } else if (platform === 'macOS') {
    zip.file(launcher, macLauncher.replace(/\r\n/g, '\n'), { unixPermissions: 0o100755 })
    zip.file('yield-ppt/Build-YieldOverviewPpt.py', macBuilder)
  } else {
    throw new Error('不支持的脚本平台')
  }

  const instructions = [
    '收益速览 PPT 组装脚本 · ' + platform,
    windows ? '需要桌面版 Microsoft PowerPoint。' : '需要 Python 3.9 或更高版本。首次运行按提示输入 y，在本目录安装依赖。',
    '',
    '1. 解压脚本包，保留 yield-ppt 文件夹。',
    '2. 将收益速览专用模板（文件名含「模板」的 .pptx）和工作台下载的「收益速览素材包-*.zip」放到启动文件旁。素材包无需解压。',
    '3. 双击「' + launcher + '」。脚本按修改时间选取最新模板和素材包，在同一目录生成新的 PPTX。',
    windows ? '请在 PowerPoint 中手动核对并替换左下角活动头图。' : '有活动头图时自动替换，否则保留模板原图。',
    '请核对生成结果，缺少的素材可能沿用模板内容。',
  ].join('\n')
  zip.file('使用说明.txt', windows ? windowsText(instructions) : instructions)
  return zip.generateAsync({ type: 'blob', platform: 'UNIX', compression: 'DEFLATE' })
}
