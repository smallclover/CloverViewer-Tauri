# 截图软件与相邻工具目录（2026-10-26）

本目录收录 **76 个产品、系统组件或相邻工具**，用于 CloverViewer 的产品规划。不是 76 个可直接替换 CloverViewer 的独立截图软件，也不是穷尽所有地区、应用商店和历史版本的清单。

调研方法：查阅产品官网、官方帮助和源码仓库；未安装并逐一实测。主流竞品深入核对功能，新兴和历史项目仅作观察。对当前收费不做金额横向排名，避免促销、地区、版本及商业许可差异造成误导。

- **A**：本轮读取到官方功能正文或仓库说明，支持表内的主要定位；不等于质量、性能或全部功能已实测。
- **B**：只完成项目存在性、概览或部分资料核对，或者资料较旧、正文受限、发行状态不明；不作为关键优劣结论的唯一依据。
- “开源”依据项目声明或公开许可证入口；本轮不是逐文件许可证审计。“闭源/非开源”指成品按专有产品提供，未把公开 issue 仓库、插件或部分客户端代码等同于整个产品开源。
- 平台栏表示本轮资料提到的主要平台，不保证各系统功能相同；Linux 尤其受 X11、Wayland 和桌面门户影响。
- 一个品牌的免费版、Pro 版、更名前后名称通常合并；仅做录屏、OCR、美化或问题反馈的产品明确标为相邻工具。
- 与本目录配套的结论见 [CloverViewer 改进分析](screenshot-competitive-analysis-2026-10-26.md)。

## 开源桌面截图、Linux 桌面与新兴项目

| 编号 | 产品与一手来源 | 平台 | 开放性 / 商业模式 | 定位与值得研究之处 | 证据 |
| ---: | --- | --- | --- | --- | :---: |
| 1 | [ShareX](https://getsharex.com/) | Windows | 开源；免费 | 综合截图、滚动、贴图、录屏、后处理和上传流程；重点学习任务预设 | A |
| 2 | [Greenshot](https://getgreenshot.org/) | Windows；Mac 另有版本 | Windows 开源；版本收费不同 | 轻量标注与导出；官网长网页描述仍提 Internet Explorer，不能当作现代浏览器普遍支持 | A |
| 3 | [Flameshot](https://flameshot.org/) | Windows / macOS / Linux | 开源；免费 | 选区内即时标注、编号、高亮、CLI；学习紧凑交互 | A |
| 4 | [ksnip](https://github.com/ksnip/ksnip) | Windows / macOS / Linux | 开源；免费 | 贴图、多标签、动作、延迟与上次区域；不同系统捕获能力不完全相同 | A |
| 5 | [eSearch](https://github.com/xushengfeng/eSearch) | Windows / macOS / Linux | 开源；免费 | 离线 OCR、贴图、翻译、万向滚动、录屏；中文用户场景的重要对手 | A |
| 6 | [Spectacle](https://apps.kde.org/spectacle/) | Linux / KDE | 开源；免费 | 桌面、显示器、活动窗口等捕获；学习原生桌面入口 | A |
| 7 | [Shutter](https://shutter-project.org/) | Linux | 开源；免费 | 标注、自动编号、延时菜单捕获；旧网页捕获依赖须另测 | A |
| 8 | [GNOME 截图 / 录屏](https://help.gnome.org/gnome-help/screen-shot-record.html) | Linux / GNOME | 开源；系统集成 | 区域、窗口、整屏的统一入口；与旧独立 gnome-screenshot 不重复计数 | A |
| 9 | [Xfce Screenshooter](https://docs.xfce.org/apps/xfce4-screenshooter/start) | Linux / Xfce | 开源；免费 | 轻量桌面捕获；参考低配置和简单流程 | A |
| 10 | [LXQt ScreenGrab](https://github.com/lxqt/screengrab) | 主要为 Linux / LXQt | 开源；免费 | 轻量截屏应用；跨平台源码不代表每个平台当前都有成熟安装包 | B |
| 11 | [grim](https://github.com/emersion/grim) | Linux / Wayland | 开源；免费 | 命令行捕获，常与选择器组合；是底层工具而非完整编辑器 | B |
| 12 | [scrot](https://github.com/resurrecting-open-source-projects/scrot) | Linux / X11 | 开源；免费 | CLI 截图和脚本自动化；不等同 Wayland 通用方案 | B |
| 13 | [maim](https://github.com/naelstrof/maim) | Linux / X11 | 开源；免费 | 区域/窗口命令行捕获；学习可组合接口 | B |
| 14 | [Satty](https://github.com/Satty-org/Satty) | Linux | 开源；免费 | 截图标注器，通常接其他捕获工具；不算独立完整捕获链 | B |
| 15 | [Lightscreen](https://github.com/ckaiser/Lightscreen) | 桌面；当前平台包待核 | 开源项目 | 轻量截图工具；仓库可访问，官网此次超时，维护状态不作断言 | B |
| 16 | [macshot](https://github.com/sw33tLie/macshot) | macOS | 开源；免费 | 截图、滚动、OCR、遮盖、录屏与美化；属于需持续观察的新兴综合工具 | A |
| 17 | [SnapX](https://github.com/SnapXL/SnapX) | 跨平台，具体版本包需核对 | 开源；免费 | ShareX 分支，强调跨平台与上传；不假定和 ShareX 功能完全一致 | B |
| 18 | [odd-snap / Yoink](https://github.com/jasperdevs/odd-snap) | Windows 已见构建说明 | 开源；许可证描述有冲突待核 | 仓库已改名，README 仍叫 Yoink；标注、OCR、录屏、本地历史和上传 | A |
| 19 | [winshotx](https://github.com/Mun1to/winshotx) | Windows | 开源（作者声明） | Rust + Tauri 2，截图、GIF/MP4、帧编辑；性能数字仅为作者声明 | B |
| 20 | [QuickShot](https://github.com/simmzl/quickshot) | Windows / macOS（作者声明） | 开源项目 | Rust 截图常驻程序，窗口吸附、贴图；稳定性未实测 | B |
| 21 | [OpenShots](https://openshots.tracekit.dev/) | Windows / macOS / Linux（作者声明） | 开源（作者声明） | 截图美化、预设、定时入口；与 CloverViewer 技术和定位相邻 | B |
| 22 | [EIMAGE](https://egoradigital.com/apps/eimage/) | Windows / macOS（官网列出） | 开源；官网称 MIT | Tauri 截图及 PNG/JPEG/WebP 输出；新兴项目观察项 | B |
| 23 | [PixCap](https://pixcap.app/) | Windows / macOS（官网列出） | 开源（作者声明） | Rust 核心配原生前端；新兴跨平台截图项目，发行成熟度未验证 | B |

## 开源 OCR、录屏和自动化相邻工具

| 编号 | 产品与一手来源 | 平台 | 开放性 / 商业模式 | 定位与值得研究之处 | 证据 |
| ---: | --- | --- | --- | --- | :---: |
| 24 | [NormCap](https://github.com/dynobo/normcap) | Windows / macOS / Linux | 开源；免费 | 框选即 OCR；学习无需进入大编辑器的取字路径 | A |
| 25 | [Umi-OCR](https://github.com/hiroi-sora/Umi-OCR) | Windows / Linux | 开源；免费 | 离线截图取字、批量/PDF OCR、二维码、CLI/HTTP；不是完整标注器替代品 | A |
| 26 | [Text Grab](https://github.com/TheJoeFin/Text-Grab) | Windows | 开源；分发渠道价格另核 | 以快速获取和处理屏幕文字为核心 | B |
| 27 | [PowerToys Text Extractor](https://learn.microsoft.com/en-us/windows/powertoys/text-extractor) | Windows | 开源套件组件；免费 | 快捷键框选直接复制文字；官方现建议截图场景使用 Snipping Tool | A |
| 28 | [Capture2Text](https://capture2text.sourceforge.net/) | Windows | 开源；免费 | 屏幕 OCR、语言切换、命令行；官网支持列表较旧，现代系统兼容另测 | A |
| 29 | [ScreenToGif](https://github.com/NickeManarin/ScreenToGif/) | Windows | 开源项目；免费 | 区域录制、逐帧编辑和 GIF/视频；偏动态捕获，非静态截图主对手 | B |
| 30 | [Kap](https://getkap.co/) | macOS | 开源；免费 | 短录屏、GIF/MP4/WebM/APNG、分享扩展；适合作为未来录屏参考 | A |
| 31 | [Screenity](https://github.com/alyssaxuu/screenity) | 浏览器扩展 | 开源；免费核心 | 录屏和讲解标注；主要是动态捕获相邻工具 | B |
| 32 | [shot-scraper](https://github.com/simonw/shot-scraper) | 浏览器自动化 / CLI | 开源；免费 | 可重复的网页截图自动化；与桌面像素滚动拼接是不同技术路线 | B |

## 闭源桌面截图与商业综合产品

| 编号 | 产品与一手来源 | 平台 | 开放性 / 商业模式 | 定位与值得研究之处 | 证据 |
| ---: | --- | --- | --- | --- | :---: |
| 33 | [Snipaste](https://www.snipaste.com/) | Windows / macOS / Linux | 闭源；个人免费基础版 / PRO；2.x 商用需付费 | 贴图、透明度、穿透、分组、恢复；最值得学习的参考图工作流 | A |
| 34 | [PixPin](https://pixpin.cn/) | Windows / macOS | 闭源；免费基础功能 / 会员 | 截图、贴图选字、长图、GIF/视频、编号；最直接的中文市场对手之一 | A |
| 35 | [Snagit / Camtasia Snagit](https://www.techsmith.com/snagit/) | Windows / macOS | 闭源；付费 | 专业说明图、滚动、步骤采集与敏感信息遮盖；学习文档表达能力 | A |
| 36 | [FastStone Capture](https://www.faststone.org/FSCaptureDetail.htm) | Windows | 闭源；试用 / 买断 | 捕获模式、贴图、OCR、编号、多标签；FSC 保留对象供以后重新编辑 | A |
| 37 | [PicPick](https://picpick.app/en/readme/) | Windows | 闭源；免费与商业许可分档 | 滚动、固定区域、控件捕获、编辑、尺子与取色；学习精确捕获与输出 | A |
| 38 | [Screenpresso](https://www.screenpresso.com/features/) | Windows | 闭源；Free / PRO | 工作区、编号、拖出分享、滚动、OCR、图文文档；学习捕获后的整理流程 | A |
| 39 | [Lightshot](https://app.prntscr.com/en/index.html) | Windows / macOS；浏览器版本 | 闭源；免费产品 | 快速框选、标注、上传链接；平台支持及网络服务须按当前版本确认 | A |
| 40 | [CleanShot X](https://cleanshot.com/) | macOS | 闭源；付费 / 云服务分档 | 捕获后浮动操作、拖出、滚动、说明标注、美化、录屏与云协作 | A |
| 41 | [Shottr](https://shottr.cc/) | macOS | 闭源；有付费许可 | 像素测量、贴图、OCR/二维码、长图、叠图与美化；偏设计/开发人群 | A |
| 42 | [Xnip](https://xnipapp.com/) | macOS | 闭源；免费试用，分档另核 | 滚动、窗口、多窗口、编号、高亮、OCR、贴图 | A |
| 43 | [iShot](https://www.better365.cn/ishot.html) | macOS | 闭源；基础版 / Pro | 长图、贴图、延时、多窗口、编号、OCR/翻译与录屏 | A |
| 44 | [Xnapper](https://xnapper.com/) | macOS | 闭源；免费使用，付费去水印 | 自动平衡留白/背景、敏感信息遮盖、OCR、历史；学习少参数美化 | A |
| 45 | [ScreenFloat](https://www.screenfloatapp.com/) | macOS | 闭源；试用 / 买断 | 浮动截图、取字、可搜索素材库、标签、复用选区、拖放与导出 | A |
| 46 | [Ashampoo Snap](https://www.ashampoo.com/en-us/snap) | Windows | 闭源；付费许可 | 截图/录屏、即时标注、编号、截图资料库与多种输出 | A |
| 47 | [WinSnap](https://www.ntwind.com/software/winsnap.html) | Windows | 闭源；买断 | 窗口边缘、透明背景、阴影与注释；学习原生窗口呈现 | A |
| 48 | [HyperSnap](https://hyperionics.com/index.asp) | Windows | 闭源；付费 | 长期演进的截图+图像编辑产品；本轮未展开所有版本差异 | B |
| 49 | [ScreenHunter](https://www.wisdom-soft.com/products/screenhunter.htm) | Windows | 闭源；Free / Plus / Pro | 截图、编辑、录屏、鼠标指针和滚动；功能按版本区分 | A |
| 50 | [Gadwin PrintScreen](https://www.gadwin.com/printscreen/) | Windows | 闭源；Free / Professional | 快速捕获、目标位置、打印和编辑分档；参考简单保存流程 | A |
| 51 | [Screenshot Captor](https://www.donationcoder.com/programs/mouser/popular-apps/screenshot-captor/) | Windows | 非开源产品；历史许可体系 | 批量截图整理的历史参考；官网当前明确为归档副本，不视为活跃维护证明 | B |
| 52 | [Apowersoft Screen Capture Pro](https://www.apowersoft.com/screen-capture-pro) | Windows | 闭源；商业产品 | 截图、编辑与分享一体化；官网产品页仍可访问，维护频率未核 | B |
| 53 | [Monosnap](https://monosnap.ai/) | 桌面，当前平台包待核 | 闭源服务；当前分档待核 | 截图与分享候选；旧域跳转 monosnap.ai，JS 页面未提供足够功能正文 | B |
| 54 | [Zight（原 CloudApp）](https://zight.com/) | Windows / macOS / Chrome | 闭源服务；免费/付费分档 | 截图、录屏、云协作、MCP；MCP 侧重请求链接和已有内容上下文 | A |
| 55 | [Droplr](https://droplr.com/) | Windows / macOS / Chrome | 闭源服务；试用 / 付费 | 截图、录屏、云链接、团队集成；适合参考外部分享流程 | A |
| 56 | [ScreenRec](https://screenrec.com/) | 桌面；平台版本需核对 | 闭源服务；免费入口，分档另核 | 截图标注、录屏、云端自动保存和分享 | A |
| 57 | [Joxi](https://joxi.ru/) | Windows / macOS / Linux；Chrome | 闭源服务；基础版 / Plus | 区域截图、文件和图片网络分享 | A |
| 58 | [Gyazo](https://gyazo.com/) | 桌面与 Web | 混合：公开 GPL 历史客户端 + 商业云服务 | 截图后即上传，收藏和搜索；不能把整个现行服务笼统标为开源 | A |

## 浏览器截图、反馈协作与美化相邻产品

| 编号 | 产品与一手来源 | 平台 | 开放性 / 商业模式 | 定位与值得研究之处 | 证据 |
| ---: | --- | --- | --- | --- | :---: |
| 59 | [FireShot](https://getfireshot.com/) | 浏览器扩展 | 闭源；免费 / Pro | 整页、全部标签页、批量、PDF 和标注；网页文档输出参考 | A |
| 60 | [GoFullPage](https://gofullpage.com/) | Chrome 等 Chromium 浏览器 | 商业分档和当前源码范围待核 | 整页截图；本轮官网可访问但正文为空，不据此断言高级功能 | B |
| 61 | [Awesome Screenshot](https://www.awesomescreenshot.com/) | 浏览器；另有桌面/移动入口 | 闭源服务；免费 / 付费 | 整页、标注、录屏和团队工具集成 | A |
| 62 | [Nimbus Capture / FuseBase Screenshot](https://thefusebase.com/screenshot/) | 浏览器扩展 | 闭源服务；版本套餐另核 | 网页截图/录屏；旧地址已转 FuseBase，避免作为两个产品重复计数 | B |
| 63 | [Marker.io](https://marker.io/) | Web / 浏览器 | 闭源；付费服务 | 截图标注连同网站反馈和开发协作上下文；非纯桌面截图器 | A |
| 64 | [Jam](https://jam.dev/) | Chrome；另有 Mac 入口 | 闭源服务；免费 / 付费 | 问题捕获与技术上下文，服务软件团队和 AI 工作流 | A |
| 65 | [Scribe](https://support.scribehow.com/hc/en-us/articles/8951146003741-New-User-Guide-Scribe-101) | 浏览器 / 桌面 | 闭源服务；免费 / 付费 | 按操作生成含截图的步骤说明；借鉴最终交付物而非直接照搬整套产品 | A |
| 66 | [Pika](https://pika.style/) | Web / 浏览器扩展 | 闭源；付费服务 | 截图背景、模板、社交尺寸、设备模型；属于美化相邻产品 | A |
| 67 | [Shots](https://shots.so/) | Web | 非开源产品；免费入口，分档另核 | 设备模型与展示图生成；不等同操作系统截图 | A |
| 68 | [shotsnapp](https://shotsnapp.com/) | Web | 非开源产品；免费入口，分档另核 | 把现成截图放入设备模型和模板；属于输出美化 | A |
| 69 | [Screenshot.Rocks](https://screenshot.rocks/) | Web / 浏览器扩展 | 开源仓库；在线产品范围另核 | 浏览器/手机外框、背景、标注；官网声明图片在浏览器内处理 | A |

## 系统、通讯应用与移动端替代方案

| 编号 | 产品与一手来源 | 平台 | 开放性 / 商业模式 | 定位与值得研究之处 | 证据 |
| ---: | --- | --- | --- | --- | :---: |
| 70 | [Windows Snipping Tool](https://support.microsoft.com/en-us/windows/apps/use-snipping-tool-to-capture-screenshots) | Windows | 闭源；系统附带 | 截图、延时、本地 OCR、邮箱/电话快速遮盖；是用户不安装其他工具的默认选择 | A |
| 71 | [macOS Screenshot](https://support.apple.com/en-gb/102646) | macOS | 闭源；系统附带 | 全屏、窗口、区域捕获和系统截图入口；不与已单列的第三方 Mac 工具混淆 | A |
| 72 | [Firefox Screenshots](https://support.mozilla.org/en-US/kb/take-screenshots-firefox) | Windows / macOS / Linux 浏览器 | 开源浏览器组件；免费 | 网页选区和整页捕获；是网页截图的零额外安装替代 | A |
| 73 | [Microsoft Edge Screenshot](https://www.microsoft.com/en-us/edge/features/screenshot) | Windows / macOS / Linux 浏览器 | 闭源成品浏览器组件；免费 | 区域、整页和标注；整页捕获不能直接证明通用桌面滚动能力 | A |
| 74 | [QQ 内置截图](https://isux.tencent.com/articles/qq-screenshot.html) | 桌面 QQ；平台能力依版本 | 闭源；应用附带 | 聊天发送与截图编辑的短路径；来源为腾讯官方历史设计文章，当前功能需实测 | B |
| 75 | [飞书内置截图](https://www.feishu.cn/hc/zh-CN/articles/319286513754) | 飞书桌面端 | 闭源；应用附带 | 标注、标签、滚动截图和消息工作流；已有安装基础形成替代 | A |
| 76 | [Picsew](https://picsew.app/) | iOS / iPadOS | 闭源；免费下载，内购分档另核 | 拼接、滚动、手动微调接缝、网页/PDF与标注；长图纠错的重要参考 | A |

## 需要特别纠正的常见误判

1. **免费不等于开源**。Snipaste、PixPin、Lightshot 不应因为免费入口就列为开源产品。
2. **开源客户端不等于整套云服务开源**。[Gyazo 公开仓库](https://github.com/gyazo/Gyazo)写有 GPL，当前商业服务的完整实现不能据此推定公开。
3. **网页整页与桌面滚动截图不是同一能力**。FireShot、Firefox、Edge 的浏览器上下文，与任意桌面窗口的逐帧拼接不能按一个勾比较。
4. **源码能编译不等于正式支持平台**。新兴 Tauri/Rust 产品与 SnapX 应检查目标系统安装包、权限和实际捕获实现。
5. **旧榜单会漏掉现行变化**。Snipaste 官网现列 Linux 下载；odd-snap 的旧链接仍叫 Yoink；Nimbus 入口已转 FuseBase。不要沿用多年前的产品状态。
6. **存在许可证冲突时保留不确定性**。odd-snap 页面标识 GPL-3.0，而 README 尾部写 MIT；引用代码前应核对实际版本的 LICENSE，本次只将其列为开源项目观察项。
7. **不要把性能宣传当横向测试结果**。Shottr、winshotx 等产品的耗时/内存宣传与 CloverViewer 没有统一机器、负载和测量口径。
8. **有 MCP 不是唯一性证明**。[Zight MCP](https://zight.com/mcp)已有正式入口，但主要面向请求链接和已有内容上下文，与 CloverViewer 直接捕获本机屏幕的服务范围不同。

## 补充候选与覆盖边界

以下仅为后续补录队列，**未计入 76 条已整理条目，也不用于确定性比较**：

| 候选 | 为什么值得后续核对 | 本轮限制 |
| --- | --- | --- |
| 微信、企业微信、钉钉内置截图 | 中国桌面用户已有安装基础、截图直接发送 | 未取得足够的一手现行功能文档；不推定各平台一致 |
| Sniptool、HotShots、DuckCapture | 轻量编辑、长尾 Windows/Linux 用户 | 需确认官方身份、当前下载和维护情况 |
| Tailor、LongShot、Stitch & Share、Screenshot Easy | 移动端拼接与交互 | 需要逐地区核对应用商店条目、开发者与内购 |
| Skitch、Jing、TinyTake | 历史上有影响力的产品和使用习惯 | 未完成官方停服/迁移公告核对，不笼统宣称仍活跃或已停止 |
| Android/iOS 及三星、小米、OPPO 等系统截图 | 手机长图、编辑、分享的默认体验 | 厂商与系统版本差异大，没有合并成一个“万能移动截图软件” |
| Chrome DevTools、Vivaldi/Opera 截图 | 网页截图的零插件替代 | 本轮未逐项核对完整现行能力，不纳入主要比较 |

覆盖重点是 Windows、macOS、Linux 桌面及浏览器，移动端仅收录对长图产品设计有直接启发的代表。纯录屏大套件、纯图像编辑器、网页截图 API 服务、自动化测试框架没有无限展开，以免稀释 CloverViewer 的直接竞品。
