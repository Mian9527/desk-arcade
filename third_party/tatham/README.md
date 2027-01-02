# 五款单人逻辑谜题

上游 [Simon Tatham’s Portable Puzzle Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/) 来自 https://git.tartarus.org/simon/puzzles.git 提交 `452591b64bd16486d92839bcf2a5be337dd7e54a`。保留原始 C 核心、绘图和浏览器接口，版权与授权见 [LICENCE](LICENCE)。本地增加 arcade-api.c.inc 与 arcade-adapter.js，用于读取结算、设置题目和还原记录。

使用 Emscripten 3.1.74，在仓库根目录执行 `python scripts/build-tatham.py --emcc /path/to/emcc.py`。构建输出随游戏发布，无需玩家安装工具。

构建脚本的 `board_drawing()` 在生成的 JS 绘制入口接入 `bridges/chart.js` 和 `tatham/tiles.js`，沿用原引擎的坐标、局部裁切与输入判定。未加载自定义绘制器或绘制函数返回 false 时沿用原绘制逻辑。视觉修改不改变规则和存档版本。
