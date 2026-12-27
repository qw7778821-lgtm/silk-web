# Silk Web

一句话开始设计网站、作品集和可编辑 PPT。先确定观众第一眼看哪里，再决定哪些文字、动作与颜色值得留下。

An agent skill for art direction, composition and motion on websites, portfolios and editable slides. [English →](README.en.md)

**[在线作品选](https://qw7778821-lgtm.github.io/silk-web/)**　·　[下载 Skill · ZIP](https://github.com/qw7778821-lgtm/silk-web/releases/latest/download/silk-web-skill.zip)

[![一句话开始设计网站、作品集和可编辑 PPT。先确定观众第一眼看哪里，再决定哪些文字、动作与颜色值得留下。](demo.gif)](https://qw7778821-lgtm.github.io/silk-web/)

[安装指南](#快速安装)　·　[看用 Silk Web 做的个人官网](https://qw7778821-lgtm.github.io/)　·　[Skill 入口](skills/silk-web/SKILL.md)　·　[复审记录](review/README.md)

## 交互案例

[![Plissé 折光台灯，切换灯罩与环境光](examples/pli/preview.jpg)](examples/pli/index.html)

| [低潮线 · 海岸影像集](examples/tide/index.html) | [Phase · 无图海报工具](examples/phase/index.html) |
| --- | --- |
| ![海岸影像集](examples/tide/preview.jpg) | ![曲线海报工具](examples/phase/preview.jpg) |
| 用方向键翻阅，或从索引选一张影像。 | 调节曲线和油墨，导出矢量 SVG。 |

[直接在线体验](https://qw7778821-lgtm.github.io/silk-web/)，也可以下载源码后打开 `examples/index.html`。试试点击 Plissé 的灯绳，或在夜间环境里调光。GitHub 文件页只显示源码。案例均为虚构概念，灯具、海岸及旧案例中的建筑和产品影像由 AI 生成。Phase 的图形完全由代码绘制。

## 设计自由度

默认自主创作。画面失焦时，先收紧一个关键画面的主次。缺少生图或预览工具时，只调整受影响的制作环节。网页与演示稿共用这套判断，具体效果取决于模型与宿主能力。安装包不含展示作品。

[往期案例](examples/archive.html) · [拖动比较新旧首屏](examples/compare.html) · [形与色](skills/silk-web/references/form.md)

## 使用方式

**只做用户指定的端、页面、功能和格式。** 指定电脑端就只做电脑端，指定手机端就只做手机端。明确要求多端或响应式时才跨端适配，通常用同一套页面，不额外出独立版本。未指定时沿用现有项目或明确的使用场景。全新普通网站默认只做一套桌面网页，不主动加手机版、移动导航、手机样稿或跨端截图。保留已有适配，不为本次修改重做其他端。尺寸、测试与附录建议均受此范围约束。

入口只保留委托边界、方向选择、制作默认值与最后复审。具体问题按需查阅附录。只支持纯文本提示的工具可以读取入口，但引用文件和可选代码需要宿主能够访问技能目录。

[如何选择渲染方式](skills/silk-web/references/render.md) · [无依赖局部光照](skills/silk-web/assets/surface-light.js) · [跨模型复测方案](review/cross-model.md)

## 用同一个标准，做不同的作品

对照[视觉复测标准](review/visual-standard.md)检查主体、独特细节和下一步操作。安装包不含该基准作品与页面模板。先从题材和用途推导构图，再决定是否需要技术增强。

- 有透明素材时可测量轮廓、按选区预览配色。没有图片也可以从已知的截面或起伏计算局部光照。
- [离线工具说明](skills/silk-web/references/studio.md) 包含受光、投影、色选、悬浮反馈和详情层的使用边界。只取当前任务需要的部分。无需图片 API 或前端框架。
- 操作预览不能证明材料实物颜色，单视角表面着色也无法推断物体背面。真实产品的外观依据由委托资料提供。

## 快速安装

已安装 Node.js 和 npx 时，可在终端运行下面这条命令，按提示选择助手。也可以直接下载上面的 ZIP。

```sh
npx skills add qw7778821-lgtm/silk-web --skill silk-web
```

[关于 CLI 与匿名安装统计](https://skills.sh/docs/faq)

1. 在仓库的 **Releases** 中下载附件 `silk-web-skill.zip`，或从仓库源码中取出 `skills/silk-web` 文件夹。
2. 解压安装包后，把包含 `SKILL.md` 的整个 `silk-web` 目录放入宿主的技能目录。使用 Codex 时，最终路径应为 `~/.codex/skills/silk-web/SKILL.md`。升级时先把旧目录备份到技能目录之外，再放入新版，避免混入旧样稿。
3. 在新会话里输入下方示例。也可以在仓库里直接让代理读取 `skills/silk-web/SKILL.md`，无需安装。

示例供人浏览。新建项目时不要照抄示例，也不要将完整仓库作为技能安装。网页示例请下载源码后在浏览器中打开 `examples/index.html`。GitHub 的代码页面显示 HTML 源码。

## 只说一句话也能开始

安装后，在支持 Agent Skills 且具备相应制作能力的工具里直接说：

> $silk-web 帮我做个面包店的网站，好看点。

也可以说“把这个页面改高级点”或“用这份材料做个公司介绍 PPT”。只要当前项目和对话能确定对象及任务，Skill 会自行选择布局、配色、重点与交互。没有上下文时，只先确认会改变方向的问题。真实公司资料和作品仍需要可靠来源。

### 产品设计与空间感

[产品特点与叙事](skills/silk-web/references/product.md) · [同心圆角与玻璃](skills/silk-web/references/geometry.md) · [局部材质](skills/silk-web/references/material.md) · [动效](skills/silk-web/references/motion.md)

产品展示先核对支撑、接合、材料和动作。每一节要新增证据、选择或操作。主视觉与卖点冲突时先修正，再考虑改用更可信的局部。面向访客的文案与开发说明分开。详见[实物与叙事](skills/silk-web/references/product.md)、[透明材质](skills/silk-web/references/material.md)和[复审取舍](skills/silk-web/references/critique.md)。

安装包提供可选的离线 CSS 材质和 JavaScript 局部光照函数，不含完整网页样稿。材质只用于已有轮廓或浮动控件。PPT 改用可编辑形状、明暗和状态对照。玻璃样式是网页近似效果，不能复现系统级实时折射。

### 没有生图工具

[面包店实测](examples/offline/bakery.html) 和 [纯代码 Dial 系列](examples/offline/dial-offline.html) 都是可单独打开的 HTML，仅随完整项目提供。前者可以切开面包查看组织，后者能切换机身颜色。无需图库、图片 API、联网字体或构建步骤。照片版建筑站和产品站则直接使用完整版里的本地图片，无需再次生成。制作新项目时，若需要真实场地、人物或商品的照片，请用自己的授权素材。

![一句话生成的面包店示例](review/bakery.png)

[简短需求处理](skills/silk-web/references/brief.md) · [无图设计方法](skills/silk-web/references/no-images.md) · [提示词与离线测试](review/brief-tests.md)

## 系列展示与圆形选色

[展示规则](skills/silk-web/references/showcase.md) · [试用 Dial 系列](examples/product/index.html) · [试印青花鱼](examples/designer/index.html#proof)

> $silk-web 请先用品牌与系列入口帮助访客辨认选择，再重点呈现主推项目。用代表性细节说明旗舰能力，最后补足配套信息和下一步入口。保留现有交互，切换颜色时只改变产品表面。

## 独立案例

[隙间建筑事务所](examples/architecture/index.html) 点击日光图形切换取景，再从庭院走到室内。

![建筑站](examples/architecture1440.png)

[Dial 01](examples/product/index.html) 可从五个圆形色样切换铝合金外观，再查看 Dial Duo、桌面配件和型号对比。用鼠标旋转圆盘，触屏横向滑动，或聚焦滑杆用方向键模拟调音。点圆心切换静音。只改变页面状态，不改设备音量。

![产品站](examples/product1440.png)

[许苇的早市小印](examples/designer/index.html) 点套色花章或选择印版，分开看三件作品的油墨层。向下浏览《青花鱼》的四种试印配色。

![个人站](examples/designer1440.png)

另有 [听域的文字版](examples/company.html) 与 [林序的音乐海报](examples/personal.html)。下载后保留各页旁的素材目录。

## 使用

> $silk-web 为室内设计工作室做一个浅色网站。请从我提供的项目图中选出最有说服力的空间，做好后按手机和桌面复拍。

> $silk-web 保留品牌标识和预约功能，去掉模板感。请比较原稿与改版，指出哪一处删减最有效。

> $silk-web 用现有品牌材料做一份可编辑的产品发布 PPT。让观众看清材料和操作，逐页渲染检查。不要虚构参数。

> $silk-web 只评审这份演示稿，按页码说明视觉中心、证据和断行问题，不改原文件。

## 视觉设计指南

[艺术指导](skills/silk-web/references/direction.md) · [光影与材质](skills/silk-web/references/material.md) · [空间构图](skills/silk-web/references/focus.md) · [字体排印](skills/silk-web/references/type.md) · [动效节奏](skills/silk-web/references/motion.md) · [设计复审](skills/silk-web/references/critique.md)

## 能力与依赖

[艺术指导](skills/silk-web/references/direction.md) · [视觉中心](skills/silk-web/references/focus.md) · [动效](skills/silk-web/references/motion.md) · [跨项目复审](skills/silk-web/references/series.md) · [网页检查](skills/silk-web/references/critique.md) · [PPT 制作与审查](skills/silk-web/references/slides.md) · [Apple 研究笔记](skills/silk-web/references/apple-study.md)

Skill 提供设计判断和工作流程。生成 PPT 需要宿主提供演示文稿工具。可选截图脚本使用 Node.js 18+，缺少 Playwright 时自动调用本机 Chrome 或 Chromium，无需 package.json，可选 PPTX 结构检查脚本使用 Python 3.9 以上版本，无需第三方库。结构检查不代替查看实际画面。

### 方法参考

[Impeccable](https://github.com/pbakaus/impeccable) 启发了分别处理视觉过载和表现不足的复审方式。[Frontend Slides](https://github.com/zarazhangrui/frontend-slides) 启发了用预览比较方向的做法。Silk Web 默认由模型根据内容选择方案，无需安装这两个项目。

## 维护与打包

在仓库根目录运行 `node tools/check-light.cjs` 和 `node tools/check-studio.cjs` 检查光照、轮廓与选区换色。运行 `python3 tools/package.py` 会在仓库的上一级生成并替换两个同名 ZIP，也可以追加一个仓库外的输出目录。脚本检查压缩包完整性、必需文件和技能内部文档路径。仅将技能安装包交给生成模型。完整项目中的案例与评审记录只供维护和比较使用。


## 许可证

Silk Web 采用 [MIT 许可证](LICENSE)。允许使用、修改、商用与再分发。分发本项目的副本或实质性部分时，请保留版权声明与许可声明。独立安装包也附有 [LICENSE](skills/silk-web/LICENSE)。

项目中的品牌研究与外部链接仅供参考，第三方商标和外部资料的权利归各自权利人所有。

如果它帮你做出了愿意展示的作品，欢迎点 Star，也欢迎分享你的作品链接。

---

[Parallax · 比照](https://github.com/qw7778821-lgtm/parallax-desktop)　·　[Shipcheck · 发布核对](https://github.com/qw7778821-lgtm/shipcheck-skill)　·　[QW Studio](https://qw7778821-lgtm.github.io/)　·　[MIT](LICENSE)
