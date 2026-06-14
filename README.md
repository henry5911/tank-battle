# 坦克大战 (Tank Battle)

一个基于 HTML5 Canvas 的坦克大战小游戏，支持玩家对战简单 AI 敌人坦克。

## 在线试玩

访问 GitHub Pages 即可直接游玩（需开启 Pages 后）：
`https://<你的用户名>.github.io/tank-battle/`

## 玩法

- **移动**：WASD
- **射击**：空格 或 J
- **重新开始**：R

保护你的基地，消灭所有敌方坦克即可获胜。被敌方坦克击中会损失一条生命，生命耗尽或基地被毁则游戏结束。

## 技术栈

- HTML5 Canvas
- 原生 JavaScript
- CSS3

## 本地运行

直接在浏览器中打开 `index.html` 即可，无需任何构建工具。

```bash
git clone https://github.com/<你的用户名>/tank-battle.git
cd tank-battle
# 用浏览器打开 index.html
```

## 项目结构

```
tank-battle/
├── index.html
├── style.css
├── game.js
└── README.md
```

## 特性

- 玩家坦克与简单 AI 敌方坦克
- 可破坏砖墙与不可破坏钢墙
- 子弹碰撞、坦克爆炸效果
- 基地保护机制
- 得分、生命、剩余敌人统计
- 游戏结束与重新开始

## 许可证

MIT
