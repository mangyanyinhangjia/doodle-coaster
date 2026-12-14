# 一笔飞车 · Doodle Coaster

画一条线，坐上自己设计的过山车。试试先画一段缓坡，接一个陡降，再绕一圈，让车头带你倒着看海。

**[在线玩](https://doodle-coaster-skyride.mangyanyinxingjia.chatgpt.site/)** · [试乘一条翻环轨道](https://doodle-coaster-skyride.mangyanyinxingjia.chatgpt.site/#ride=1B5BeMR1LXW48fpzThCRdeRFOZbFOWqbyYvzTjH4Araxa1GFO9aen090e) · [下载源码 ZIP](https://github.com/mangyanyinhangjia/doodle-coaster/archive/HEAD.zip)

![海岛上的橙色过山车轨道和下方的蓝色手绘曲线](preview.png)

## 怎么玩

1. 用鼠标或手指在画板上一笔画出轨道。先落笔的地方是起点，松手的地方是终点。
2. 点击 **开始乘坐**，用第一视角看沿途的灯塔、风车和热气球。左下角的小地图会标出你在笔迹上的位置。
3. 点击 **分享轨道**，复制链接发给朋友。朋友打开链接就能试乘，之后你再重画也不会改变已经发出的路线。

电脑上可以用空格键发车、暂停或继续，按 Esc 回到画板，按 Ctrl+Z 或 ⌘+Z 撤销上一次绘制。

## 本地运行

下载 ZIP，**完整解压**，用浏览器打开 `index.html`。游戏资源都在目录里，无需安装依赖或联网。浏览器支持 WebGL 时使用 Three.js 绘制场景，否则自动切换到 Canvas 2D。

也可以克隆仓库后直接修改源文件。

```sh
git clone https://github.com/mangyanyinhangjia/doodle-coaster.git
cd doodle-coaster
```

修改后保存并刷新页面即可看到结果。若已安装 Python，也可以在项目目录运行 `python -m http.server 8000 --bind 127.0.0.1`，然后在浏览器打开 `http://127.0.0.1:8000/`。

## 从哪里开始改

| 想改什么 | 文件 | 从这里入手 |
| --- | --- | --- |
| 界面与手机布局 | [index.html](index.html)、[style.css](style.css) | 画板、按钮和乘坐面板 |
| 默认路线、交互、音效 | [app.js](app.js) | `demo`、`randomTrack()`、`startSound()` |
| 高度、弯道与速度 | [track.js](track.js) | `centerline()`、`CoasterTrack.build()` |
| 海岛、轨道和第一视角镜头 | [world.js](world.js) | `buildScenery()`、`rails()`、`SeasideRide` |
| 热气球、灯塔、帆船和风车 | [props.js](props.js) | `ParkProps` |
| 低配置设备的画面 | [fallback.js](fallback.js) | `CanvasRide` |
| 分享链接 | [share.js](share.js) | `RideLink.encode()`、`RideLink.decode()` |

画板是轨道的侧视图。游戏按笔顺采样、平滑笔迹，再沿第三个方向增加间距，让回环和交叉段在空间里错开。车速会随坡度和曲率变化。这里的运动模型为游戏体验而设计。

### 分享和自行部署

轨道数据保存在网址的 `#ride=` 片段里。接收方从链接重建同一条路线，不需要数据库或账号。链接包含路线本身，任何拿到完整链接的人都能查看和转发。长笔迹会简化至最多 400 个点。

把仓库里的静态文件按原目录放到网页服务器即可部署。在线版会用当前页面地址生成分享链接。双击打开的本地版和 localhost 预览默认生成指向上方公开演示站的链接，避免把本机路径发给朋友。自行搭建演示站后，可以修改 [app.js](app.js) 里的 `publicDemo`。

### 验证修改

如果已安装 Node.js，运行 `node test.cjs` 可检查画线、翻环、分享往返和无效链接处理。运行游戏本身不需要 Node.js。

## 许可

项目使用 [MIT 许可证](LICENSE)。欢迎下载、修改、再发布或商用，请保留版权和许可证声明。

随仓库分发的 `three.min.js` 来自 [Three.js 0.160.1](https://www.npmjs.com/package/three/v/0.160.1)，其[源代码](https://github.com/mrdoob/three.js/tree/r160)及[独立的 MIT 许可证](three-license.txt)归 Three.js 作者所有。分发时请一并保留第三方许可声明。
