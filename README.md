# 记忆殿堂 · THE MEMORY PALACE — REBORN

> *“Memory does not obey geometry. A room can feel larger inside than outside; corridors loop back altered; doorways lead somewhere different the second time.”*  
> 「记忆从不服从几何——厅堂之内可阔于其外，同一扇门扉二次穿过已通往异境。」

**Live Exhibition · 在线展览**：https://yns34-hub.github.io/antigravity/

---

## 视觉预览 · Visual Preview

| 开场序幕 · Curatorial Prologue | I · 中庭与折射巨石 · The Atrium |
| :---: | :---: |
| ![Prologue](docs/screenshots/00-prologue.png) | ![Atrium](docs/screenshots/01-atrium-entry.png) |

| II · 聆听室与声学镜 · Listening Room | III · 无尽回廊 · Infinite Corridor |
| :---: | :---: |
| ![Listening Room](docs/screenshots/03-listening-room.png) | ![Infinite Corridor](docs/screenshots/04-infinite-corridor.png) |

---

## 空间结构 · The Three Architectural Spaces

- **I · 中庭（The Atrium）**：`14m × 70m × 32m` 石灰石纪念性长厅，顶部格栅天光每 `5m` 投下节奏光带；末端悬浮 `0.35m` 的低铁玻璃巨石实时折射对侧空间，侧壁投影着个人数字实验作品，穿过回廊重返时整座中庭会化作温暖余晖。
- **II · 聆听室（The Listening Room）**：直径 `28m` 的圆厅与天眼采光孔，环绕 `96` 道随声波频率呼吸开合的石翼；中央悬浮 `8.4m` 抛物面声学反射镜，支持内置生成式泛音合奏或拖入本地音频重塑空间光影。
- **III · 无尽回廊（The Infinite Corridor）**：非欧几里得环形折叠回廊，连续转弯后会悄悄改变光向与色调，并将你留存的 HDR 记忆玻璃悬置在廊道前方。

---

## 技术管线 · Rendering Architecture

- **WebGL2 多通道管线**：平面镜面反射 → 实体与石材微理着色 → 斜近裁剪面非欧传送门（Lengyel Oblique Near Plane）→ 双面低铁玻璃色散折射 → 1/4 分辨率体积光步进 → HDR 泛光金字塔 → ACES 电影级色调映射。
- **策展式双语 HUD**：米白宋体中文与 Cormorant Garamond 斜体、低饱和深棕灰柔幕与哑金细线系统。

---

## 本地开发 · Quick Start

```bash
git clone https://github.com/YNS34-hub/antigravity.git
cd antigravity
npm install
npm run dev
```

生产构建与本地真机截图验证：

```bash
npm run build
npm run preview
npm run qa:shots
```

## License

[MIT](LICENSE) © 2026 Jie Tian (YNS34-hub)
