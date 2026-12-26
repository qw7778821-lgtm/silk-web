# 无生图服务时的局部工具

先决定证据和画面，再取所需的函数或样式。全部可选，无网络、无模板。将所需代码随目标项目交付，单文件页面可内联。不要把技能安装路径写进成品。文字、控件和初始可读画面保留在原生层。

## 有授权素材

读入已解码、可合法访问的本地素材。Canvas 使用原图尺寸与 sRGB 的 getImageData 结果。像素不可读时保留原图或用独立授权配色图，不绕过浏览器限制。

- [studio.js](../assets/studio.js) 的 silkStudio.measure(frame,16) 按透明度返回可见像素边界 left、top、width、height 及透明度重心 cx、cy。全透明返回 null。先用可用宽高与可见宽高比值中的较小者等比缩放，再按轮廓调整位置。重心只供参考，长柄、投影和透明材料需目检。无透明通道的实底照片按原画幅排。
- silkStudio.tint(frame,mask,from,to) 返回新的 RGBA 字节。mask 为同尺寸单通道 Uint8Array，0 保护、255 替换，中间值柔化边缘。优先用原有图层或按结构画选区，排除文字、镜头、金属件和背景。from 取表面中间调，to 为目标色，均用六位十六进制。以原始帧为起点，保留透明度与明暗走势。用 new ImageData(bytes,width,height) 写回。原色直接恢复原帧。每次比较最深和最浅版本的边缘、高光和保护区。没有可靠选区就不强行换色。此为近似预览，不能称作无损或真实色样。
- silkStudio.shadow(span,lift,light) 输入支撑宽度、离地距离（同单位像素）和朝光源的二维向量，屏幕向下为正。按实际接触点放置柔化的局部投影，返回横向偏移、模糊、透明度和宽度建议。着地时保留近处窄暗部，已有投影、无承托面或不需要悬浮时跳过。检查裁切。

## 完全没有素材

先找最能代表用途且几何已知的一处表面。在真实资料允许的范围或明确的概念设计中，从截面、缝隙、折叠或压纹推导轮廓。先在最终显示尺寸看灰模。关闭纹理仍应看得出主角。简单轮廓用 SVG，粗糙度与高低起伏决定卖点时才用下列计算。不要为每个页面生成装饰纹理。

先加载 [surface-light.js](../assets/surface-light.js) 和 [studio.js](../assets/studio.js)。由项目提供 heightAt(u,v)，输入 0 到 1 的归一化位置，返回该点向观察者凸起的像素高度，轮廓外返回 null。用连续曲线过渡倒角，远景减弱纹理，尺寸改变时按比例缩放高度。

```js
const normal = silkStudio.relief(width, height, heightAt);
const pixels = silkSurface(width, height, normal, material);
ctx.putImageData(new ImageData(pixels, width, height), 0, 0);
```

material 选项见[材质](material.md)。这是单视角表面光照，不生成背面或真实透明折射。先小尺寸试算，缓存结果，不在滚动或每帧重复运行。若必须绕物体旋转，见[渲染方式](render.md)。PPT 要求原生编辑时按真实前后关系组织形状，保留可编辑的关键部件，不把 Canvas 整页贴入。

## 有必要时才加操作

从 [controls.css](../assets/controls.css) 按需选用，保留相应的媒体查询。样式不带业务逻辑，不规定页面布局。

- 真实选择题用 fieldset 和 legend。每个 label.silk-chip 包含同组原生 radio、紧邻的 i（aria-hidden，设置 --swatch）和简洁色名。保留可见名称或一处当前名称，并为每项提供可访问名称。高对比模式须让各选项能用文字区分。用 change 同步选择，别重建焦点或重置其他操作。
- 独立短任务才考虑 dialog.silk-detail。用 showModal() 打开，关联可见标题，给出关闭按钮，保留 Esc 和焦点归还，长内容可以滚动。无脚本时关键信息仍能读到。普通补充说明优先原生 details，主流程不用弹窗。
- 只有可操作物体才考虑给按钮或链接里的独立视觉层加 silk-lift。默认无旋转。若旋转有助识别结构，可微调 --silk-turn。不要叠加到已有变换或把有支撑的物体悬空。触屏与减少动效不依赖悬停。
