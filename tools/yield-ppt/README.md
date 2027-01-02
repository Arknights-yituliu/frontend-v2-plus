# 收益速览 PPT 本地组装器

在 `/lb/yield-ppt` 点击「下载脚本」，按系统选择 Windows 或 macOS。脚本包不含模板和本期素材。

1. 解压脚本包，保留 `yield-ppt` 子目录。把文件名含「模板」的收益速览专用 PPTX 和工作台下载的 `收益速览素材包-*.zip` 放到启动文件旁，素材包无需解压。
2. Windows 双击 `组装收益速览PPT.cmd`，需要桌面版 PowerPoint。macOS 双击 `组装收益速览PPT.command`，需要 Python 3.9 及以上，首次按提示安装依赖。
3. 双击启动时按修改时间选取最新模板和素材包，并在同目录生成新的 PPTX。macOS 自动读取包内活动头图，Windows 需要手动替换。

## Windows 命令行

需要本机安装 Microsoft PowerPoint。工具通过 PowerPoint 自动化编辑模板副本，因此会保留模板原有的动画。

### 使用方式

1. 在 `/lb/yield-ppt` 选择本期素材包目录，生成并写入素材与 `yield-overview-manifest.json`。
2. 将下载的素材包 ZIP 或其解压目录和模板 PPT 放在本期目录下。脚本会自动解压唯一的素材包 ZIP 到 `.yield-ppt-unpacked`，例如：
   `D:\AK\2026\A202608\A2608收益速览\收益速览素材包-07310432.zip`
3. 运行：

```bat
Generate-YieldOverviewPpt.cmd "D:\AK\2026\A202608\A2608收益速览" "A2608-收益速览模板.pptx"
```

默认输出为 `模板文件名去除“模板”-AS-HHMM.pptx`，例如 `A2608-收益速览-AS-0432.pptx`。也可以指定输出文件名：

```bat
Generate-YieldOverviewPpt.cmd "D:\AK\2026\A202608\A2608收益速览" "A2608-收益速览模板.pptx" "A2608-收益速览.pptx"
```

指定第 4 个参数时优先使用该 ZIP。未指定时，脚本会优先读取本期根目录的 `yield-overview-manifest.json`；若根目录没有，会自动解压唯一的素材包 ZIP。没有 ZIP 时，若子目录中恰好有一份 manifest，也会自动使用。多个素材包 ZIP 不会擅自选择，需在命令的第 4 个参数中指定 ZIP 文件名；模板与输出文件必须位于本期目录内。

素材包可以不完整。缺失图片时，脚本会保留对应模板内容，方便在 PowerPoint 中手动补齐；搓玉表始终保留模板原样。组装完成后可直接打开输出文件修改标题、补图或添加自由发挥页，不需要再手动把已导出的图片塞入模板。
