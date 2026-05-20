# Particle Site

一个基于 React、TypeScript、Vite 和 Three.js 的交互式粒子可视化网站。项目支持音频驱动粒子律动、图片采样成像、五种粒子预设模式，以及玻璃态控制面板和调试面板。

## 功能特性

- 全屏 WebGL 粒子舞台，默认显示流动粒子动画
- 五种粒子模式：Flow、Pulse、Vortex、Wave、Burst
- 上传音频后，粒子会根据低频、中频、高频能量变化
- 上传图片后，粒子会根据图片像素重构图像轮廓
- 音频和图片可以同时使用，形成图片轮廓并随音乐律动
- 控制面板支持实时调节粒子数量、大小、速度、反应强度、色相和阻尼
- 调试面板显示 FPS、粒子数量、音频频谱、波形和频段能量
- 自定义光晕光标和深色玻璃态界面
- 桌面和移动端响应式布局

## 技术栈

- React 19
- TypeScript
- Vite
- Three.js
- Web Audio API
- Canvas 2D ImageData
- CSS Glassmorphism

## 快速开始

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

默认访问地址：

```text
http://127.0.0.1:5173/
```

生产构建：

```bash
npm run build
```

代码检查：

```bash
npm run lint
```

预览生产构建：

```bash
npm run preview
```

## 使用说明

1. 打开页面后会自动显示默认粒子动画。
2. 点击左下角 `CONTROLS` 打开控制面板。
3. 点击 `AUDIO` 上传音频文件，支持浏览器可播放的音频格式。
4. 点击 `IMAGE` 上传图片文件，粒子会根据图片像素重构图像。
5. 使用顶部导航切换 Flow、Pulse、Vortex、Wave、Burst 模式。
6. 点击右下角 `DEBUG` 查看实时性能和音频分析数据。

## 参数说明

- `Particles`：粒子数量，范围 1,000 到 50,000
- `Size`：粒子大小
- `Speed`：动画速度
- `Reactivity`：音频响应强度
- `Hue Shift`：基础粒子色相偏移
- `Damping`：运动阻尼，数值越高越平滑

## 项目结构

```text
particle-site/
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── components/
│   │   ├── DebugPanel.tsx
│   │   ├── OrbCursor.tsx
│   │   ├── ParticleStage.tsx
│   │   ├── SettingsPanel.tsx
│   │   ├── SliderControl.tsx
│   │   └── TopNav.tsx
│   ├── hooks/
│   │   └── useAudioAnalyser.ts
│   ├── particles/
│   │   └── ParticleEngine.ts
│   ├── App.tsx
│   ├── index.css
│   ├── main.tsx
│   └── types.ts
├── index.html
├── package.json
└── vite.config.ts
```

## 验证状态

当前版本已通过：

```bash
npm run lint
npm run build
```

构建时可能出现 Vite chunk size warning，这是 Three.js 等依赖打包后的体积提醒，不影响功能运行。

## 许可证

当前项目未指定许可证。如需开源发布，请根据实际用途补充 LICENSE 文件。
